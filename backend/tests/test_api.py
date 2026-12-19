from concurrent.futures import ThreadPoolExecutor
import pytest
from fastapi.testclient import TestClient
from wintergrid.api import create_app
from wintergrid.repository import SQLiteRepository


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(SQLiteRepository(tmp_path / "api.db"))) as c:
        yield c


def test_end_to_end(client):
    assert client.get("/api/health").json()["status"] == "ok"
    a = client.get("/api/analysis").json()
    assert len(a["state"]["shelters"]) == 12 and len(a["state"]["warehouses"]) == 4
    assert a["summary"]["unmet"] > 0
    assert (
        client.post("/api/scenarios", json={"temperature_drop": 10}).json()["persisted"]
        is False
    )
    assert client.get("/api/analysis").json() == a
    assert (
        client.post(
            "/api/donations",
            json={"warehouse_id": "w1", "resource": "blankets", "quantity": 25},
        ).status_code
        == 201
    )
    assert (
        client.post(
            "/api/requests",
            json={"shelter_id": "s01", "resource": "blankets", "quantity": 10},
        ).status_code
        == 201
    )
    assert client.post("/api/plans/commit", json={"version": 0}).status_code == 409
    updated = client.get("/api/analysis").json()
    assert updated["state"]["warehouses"][0]["stock"]["blankets"] == 205
    assert (
        client.post(
            "/api/plans/commit", json={"version": updated["state"]["version"]}
        ).status_code
        == 200
    )
    missions = client.get("/api/analysis").json()["state"]["missions"]
    assert missions
    m = missions[0]["id"]
    assert (
        client.patch(
            f"/api/missions/{m}", json={"status": "delivered", "volunteer": "Anita"}
        ).status_code
        == 409
    )
    assert (
        client.patch(
            f"/api/missions/{m}", json={"status": "claimed", "volunteer": "Anita"}
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/missions/{m}", json={"status": "claimed", "volunteer": "Ravi"}
        ).status_code
        == 409
    )
    assert (
        client.patch(
            f"/api/missions/{m}", json={"status": "in-transit", "volunteer": "Ravi"}
        ).status_code
        == 409
    )
    for status in ["in-transit", "delivered"]:
        assert (
            client.patch(
                f"/api/missions/{m}", json={"status": status, "volunteer": "Anita"}
            ).status_code
            == 200
        )
    assert (
        client.get("/api/analysis").json()["state"]["missions"][0]["status"]
        == "delivered"
    )


def test_invalid_requests_and_not_found(client):
    for resource, quantity in [("blankets", -1), ("invalid", 10), ("blankets", 0)]:
        assert (
            client.post(
                "/api/donations",
                json={"warehouse_id": "w1", "resource": resource, "quantity": quantity},
            ).status_code
            == 422
        )
    assert (
        client.post(
            "/api/donations",
            json={"warehouse_id": "missing", "resource": "blankets", "quantity": 10},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/scenarios", json={"unavailable_warehouses": ["missing"]}
        ).status_code
        == 404
    )
    assert (
        client.post("/api/scenarios", json={"donation_quantity": 10}).status_code == 404
    )
    assert (
        client.post("/api/scenarios", json={"temperature_drop": -2}).status_code == 422
    )


def test_atomic_mission_claims(client):
    assert client.post("/api/plans/commit", json={"version": 0}).status_code == 200
    mid = client.get("/api/analysis").json()["state"]["missions"][0]["id"]
    with ThreadPoolExecutor(2) as pool:
        outcomes = list(
            pool.map(
                lambda name: client.patch(
                    f"/api/missions/{mid}",
                    json={"status": "claimed", "volunteer": name},
                ).status_code,
                ["Anita", "Ravi"],
            )
        )
    assert sorted(outcomes) == [200, 409]


def test_authentication(client, monkeypatch):
    monkeypatch.setenv("WINTERGRID_API_KEY", "test-only-key")
    assert client.get("/api/analysis").status_code == 401
    assert (
        client.get("/api/analysis", headers={"X-API-Key": "test-only-key"}).status_code
        == 200
    )
    assert client.get("/api/health").status_code == 200


def test_weather_failure_retains_labeled_data(client, monkeypatch):
    async def fail(_):
        raise ValueError("provider down")

    monkeypatch.setattr("wintergrid.api.fetch_weather", fail)
    before = client.get("/api/analysis").json()
    assert client.post("/api/weather/refresh").status_code == 502
    assert client.get("/api/analysis").json() == before


def test_weather_success(client, monkeypatch):
    from wintergrid.models import Weather

    async def fake(shelters):
        return {
            s.id: Weather(
                minimum_c=7,
                wind_kph=12,
                source="open-meteo",
                observed_at="2026-12-19T00:00:00Z",
            )
            for s in shelters
        }

    monkeypatch.setattr("wintergrid.api.fetch_weather", fake)
    assert client.post("/api/weather/refresh").json()["updated"] == 12
    assert (
        client.get("/api/analysis").json()["state"]["shelters"][0]["weather"]["source"]
        == "open-meteo"
    )


def test_cloud_mode_fails_closed_without_key(client, monkeypatch):
    monkeypatch.setenv("WINTERGRID_REPOSITORY", "dynamodb")
    monkeypatch.delenv("WINTERGRID_API_KEY", raising=False)
    assert client.get("/api/analysis").status_code == 503


def test_lambda_http_api_adapter(tmp_path, monkeypatch):
    from mangum import Mangum

    repo = SQLiteRepository(tmp_path / "lambda.db")
    handler = Mangum(create_app(repo), lifespan="off")
    event = {
        "version": "2.0",
        "routeKey": "GET /api/analysis",
        "rawPath": "/api/analysis",
        "rawQueryString": "",
        "headers": {"host": "example.test"},
        "requestContext": {
            "http": {
                "method": "GET",
                "path": "/api/analysis",
                "sourceIp": "127.0.0.1",
                "protocol": "HTTP/1.1",
            },
            "stage": "$default",
        },
        "isBase64Encoded": False,
    }
    import json

    result = handler(event, {})
    assert result["statusCode"] == 200
    assert len(json.loads(result["body"])["state"]["shelters"]) == 12


def test_repeated_inventory_requests_are_keyed_and_atomic(client):
    body = {"warehouse_id": "w1", "resource": "blankets", "quantity": 25}
    headers = {"Idempotency-Key": "donation-audit-001"}
    with ThreadPoolExecutor(2) as pool:
        responses = list(
            pool.map(
                lambda _: client.post("/api/donations", json=body, headers=headers),
                range(2),
            )
        )
    assert all(r.status_code == 201 for r in responses)
    assert responses[0].json() == responses[1].json()
    state = client.get("/api/analysis").json()["state"]
    assert state["warehouses"][0]["stock"]["blankets"] == 205
    assert len(state["donations"]) == 1
    assert (
        client.post(
            "/api/donations", json={**body, "quantity": 30}, headers=headers
        ).status_code
        == 409
    )
    request = {"shelter_id": "s01", "resource": "blankets", "quantity": 10}
    initial = state["shelters"][0]["demand"]["blankets"]
    for _ in range(2):
        assert (
            client.post(
                "/api/requests",
                json=request,
                headers={"Idempotency-Key": "request-audit-001"},
            ).status_code
            == 201
        )
    assert (
        client.get("/api/analysis").json()["state"]["shelters"][0]["demand"]["blankets"]
        == initial + 10
    )
    assert (
        client.post(
            "/api/donations", json=body, headers={"Idempotency-Key": "bad"}
        ).status_code
        == 422
    )


def test_cors_exact_origin_and_idempotency_header(client):
    response = client.options(
        "/api/donations",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "x-api-key,idempotency-key,content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    denied = client.options(
        "/api/donations",
        headers={
            "Origin": "https://untrusted.invalid",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert "access-control-allow-origin" not in denied.headers


def test_non_ascii_operator_header_is_rejected_without_server_error(
    client, monkeypatch
):
    monkeypatch.setenv("WINTERGRID_API_KEY", "ascii-test-key")
    response = client.get("/api/analysis", headers=[(b"x-api-key", b"\xc3\xa9")])
    assert response.status_code == 401


@pytest.mark.parametrize(
    "body", ['{"temperature_drop": NaN}', '{"temperature_drop": Infinity}']
)
def test_nonfinite_json_returns_validation_error_not_server_error(client, body):
    response = client.post(
        "/api/scenarios", content=body, headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422
    assert response.json()["detail"]
