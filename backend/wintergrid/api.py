import os
import hmac
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from mangum import Mangum
from .repository import repository, Conflict, NotFound
from .models import Donation, Request, Commit, Scenario, MissionUpdate
from .service import analysis, simulate, commit, find, now, once
from .weather import fetch_weather


def create_app(repo=None):
    @asynccontextmanager
    async def lifespan(app):
        app.state.repo = repo or repository()
        yield

    app = FastAPI(
        title="WinterGrid API",
        version="1.0.0",
        lifespan=lifespan,
        description="Fictional winter relief operations. Risk scores are operational heuristics, not medical advice.",
    )
    if repo is not None:
        app.state.repo = repo
    app.add_middleware(
        CORSMiddleware,
        allow_origins=os.getenv(
            "WINTERGRID_CORS", "http://localhost:5173,http://localhost:3000"
        ).split(","),
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Content-Type", "X-API-Key", "Idempotency-Key"],
    )

    def get_repo():
        if not hasattr(app.state, "repo"):
            app.state.repo = repo or repository()
        return app.state.repo

    def authorize(x_api_key: str | None = Header(default=None)):
        key = os.getenv("WINTERGRID_API_KEY")
        if os.getenv("WINTERGRID_REPOSITORY") == "dynamodb" and not key:
            raise HTTPException(503, "Cloud authentication is not configured")
        if key and (
            not x_api_key or not hmac.compare_digest(x_api_key.encode(), key.encode())
        ):
            raise HTTPException(401, "Valid operator API key required")

    @app.exception_handler(RequestValidationError)
    async def validation_handler(request, exc):
        # Do not echo raw inputs (including non-finite JSON floats) into JSON errors.
        return JSONResponse(
            status_code=422,
            content={
                "detail": [
                    {
                        "loc": list(error["loc"]),
                        "msg": error["msg"],
                        "type": error["type"],
                    }
                    for error in exc.errors()
                ]
            },
        )

    @app.exception_handler(Conflict)
    async def conflict_handler(request, exc):
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(NotFound)
    async def missing_handler(request, exc):
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.get("/api/health")
    def health(r=Depends(get_repo)):
        r.read()
        return {
            "status": "ok",
            "mode": "dynamodb"
            if os.getenv("WINTERGRID_REPOSITORY") == "dynamodb"
            else "local-sqlite",
        }

    @app.get("/api/analysis", dependencies=[Depends(authorize)])
    def dashboard(r=Depends(get_repo)):
        return analysis(r.read())

    @app.post("/api/scenarios", dependencies=[Depends(authorize)])
    def scenario(body: Scenario, r=Depends(get_repo)):
        return simulate(r.read(), body)

    @app.post("/api/plans/commit", dependencies=[Depends(authorize)])
    def commit_plan(body: Commit, r=Depends(get_repo)):
        return r.mutate(lambda state: commit(state, body.version, body.method))

    @app.post("/api/donations", status_code=201, dependencies=[Depends(authorize)])
    def donate(
        body: Donation,
        r=Depends(get_repo),
        idempotency_key: str | None = Header(
            default=None, min_length=8, max_length=80, pattern=r"^[A-Za-z0-9_-]+$"
        ),
    ):
        def apply(state):
            w = find(state.warehouses, body.warehouse_id)
            w.stock[body.resource] = w.stock.get(body.resource, 0) + body.quantity
            record = {**body.model_dump(), "created_at": now()}
            state.donations.append(record)
            return record

        return r.mutate(
            lambda state: once(
                state, idempotency_key, "donation", body.model_dump(), apply
            )
        )

    @app.post("/api/requests", status_code=201, dependencies=[Depends(authorize)])
    def request(
        body: Request,
        r=Depends(get_repo),
        idempotency_key: str | None = Header(
            default=None, min_length=8, max_length=80, pattern=r"^[A-Za-z0-9_-]+$"
        ),
    ):
        def apply(state):
            s = find(state.shelters, body.shelter_id)
            s.demand[body.resource] = s.demand.get(body.resource, 0) + body.quantity
            return {"shelter_id": s.id, "demand": dict(s.demand)}

        return r.mutate(
            lambda state: once(
                state, idempotency_key, "request", body.model_dump(), apply
            )
        )

    @app.patch("/api/missions/{mission_id}", dependencies=[Depends(authorize)])
    def update_mission(mission_id: str, body: MissionUpdate, r=Depends(get_repo)):
        def apply(state):
            m = find(state.missions, mission_id)
            allowed = {
                "pending": "claimed",
                "claimed": "in-transit",
                "in-transit": "delivered",
            }
            if allowed.get(m.status) != body.status:
                raise Conflict("Invalid transition or mission already claimed")
            if m.volunteer and m.volunteer != body.volunteer:
                raise Conflict("Mission belongs to another volunteer")
            m.volunteer = body.volunteer
            m.status = body.status
            return m.model_dump()

        return r.mutate(apply)

    @app.post("/api/weather/refresh", dependencies=[Depends(authorize)])
    async def weather(r=Depends(get_repo)):
        state = r.read()
        try:
            records = await fetch_weather(state.shelters)
        except Exception:
            raise HTTPException(
                502,
                "Weather provider unavailable. Previous data retained with its existing source and timestamp; verify conditions locally.",
            )

        def apply(current):
            if current.version != state.version:
                raise Conflict("State changed during weather refresh; try again")
            for s in current.shelters:
                s.weather = records[s.id]
            return {"updated": len(records), "source": "open-meteo"}

        return r.mutate(apply)

    return app


app = create_app()
handler = Mangum(app, lifespan="off")
