from concurrent.futures import ThreadPoolExecutor
import pytest
from wintergrid.demo import seed
from wintergrid.models import Scenario, RESOURCES, Weather
from wintergrid.risk import score, DEFAULT_WEIGHTS
from wintergrid.optimizer import allocate
from wintergrid.service import simulate, commit
from wintergrid.repository import SQLiteRepository, Conflict


@pytest.mark.parametrize("temperature", [-90, -10, 0, 10, 60])
def test_risk_boundaries(temperature):
    s = seed().shelters[0]
    s.weather.minimum_c = temperature
    r = score(s)
    assert 0 <= r["score"] <= 100
    assert abs(sum(c["points"] for c in r["contributions"]) - r["score"]) < 0.04


def test_risk_extremes_and_missing_weather():
    s = seed().shelters[0]
    s.weather = None
    assert score(s)["weather_missing"]
    assert "conservative" in score(s)["explanation"][0]
    s.weather = Weather(minimum_c=-90, wind_kph=300)
    s.vulnerable = s.people
    s.protection = 0
    s.received = {r: 0 for r in RESOURCES}
    s.demand = {r: s.people * 3 for r in RESOURCES}
    assert score(s)["score"] == 100
    s.weather = Weather(minimum_c=60, wind_kph=0)
    s.protection = 1
    s.vulnerable = 0
    s.demand = {r: 0 for r in RESOURCES}
    assert score(s)["score"] == 0


def test_configurable_weights():
    s = seed().shelters[0]
    w = {r: 0 for r in DEFAULT_WEIGHTS}
    w["protection"] = 1
    assert score(s, w)["score"] == 65
    with pytest.raises(ValueError):
        score(s, {"temperature": -1})


@pytest.mark.parametrize("method", ["optimized", "baseline"])
def test_constraints_and_determinism(method):
    state = seed()
    before = state.model_dump()
    p = allocate(state, method)
    assert p == allocate(state, method)
    assert before == state.model_dump()
    assert 0 < p["metrics"]["coverage"] < 100
    assert p["metrics"]["unmet"] > 0
    for w in state.warehouses:
        for r in RESOURCES:
            outgoing = sum(
                m["quantity"]
                for m in p["movements"]
                if m["warehouse_id"] == w.id and m["resource"] == r
            )
            assert 0 <= outgoing <= w.stock[r]
            assert p["remaining_inventory"][w.id][r] == w.stock[r] - outgoing
    for s in state.shelters:
        for r in RESOURCES:
            incoming = sum(
                m["quantity"]
                for m in p["movements"]
                if m["shelter_id"] == s.id and m["resource"] == r
            )
            assert 0 <= incoming <= s.demand[r]
            assert p["unmet_by_shelter"][s.id][r] == s.demand[r] - incoming
    assert all(isinstance(m["quantity"], int) for m in p["movements"])


@pytest.mark.parametrize("method", ["optimized", "baseline"])
def test_zero_stock_and_zero_demand(method):
    s = seed()
    for w in s.warehouses:
        w.stock = {r: 0 for r in RESOURCES}
    p = allocate(s, method)
    assert p["movements"] == [] and p["metrics"]["allocated"] == 0
    for shelter in s.shelters:
        shelter.demand = {r: 0 for r in RESOURCES}
    assert allocate(s, method)["metrics"]["coverage"] == 100


def test_minimum_floor_when_feasible():
    state = seed()
    p = allocate(state)
    for s in state.shelters:
        for r in RESOURCES:
            incoming = s.demand[r] - p["unmet_by_shelter"][s.id][r]
            assert incoming >= int(s.demand[r] * 0.25)


def test_warehouse_excluded_and_scenario_isolation():
    state = seed()
    before = state.model_dump()
    result = simulate(
        state,
        Scenario(
            temperature_drop=8,
            demand_increase_pct=25,
            shortage_pct=20,
            unavailable_warehouses=["w1"],
            donation_quantity=50,
            donation_warehouse_id="w2",
        ),
    )
    assert state.model_dump() == before
    assert result["persisted"] is False
    assert not any(
        m["warehouse_id"] == "w1" for m in result["after"]["plan"]["movements"]
    )
    assert (
        result["after"]["summary"]["critical_shelters"]
        >= result["before"]["summary"]["critical_shelters"]
    )
    assert result == simulate(
        state,
        Scenario(
            temperature_drop=8,
            demand_increase_pct=25,
            shortage_pct=20,
            unavailable_warehouses=["w1"],
            donation_quantity=50,
            donation_warehouse_id="w2",
        ),
    )


def test_concurrent_commit(tmp_path):
    repo = SQLiteRepository(tmp_path / "test.db")

    def attempt(_):
        try:
            return repo.mutate(lambda s: commit(s, 0, "optimized"))
        except Conflict:
            return "conflict"

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt, range(2)))
    assert results.count("conflict") == 1
    state = repo.read()
    assert state.version == 1 and len(state.allocations) == 1
    assert all(q >= 0 for w in state.warehouses for q in w.stock.values())
    assert len(state.missions) > 0


def test_failed_mutation_rolls_back(tmp_path):
    repo = SQLiteRepository(tmp_path / "test.db")
    before = repo.read()

    def fail(s):
        s.warehouses[0].stock["blankets"] = 0
        raise Conflict("cancel")

    with pytest.raises(Conflict):
        repo.mutate(fail)
    assert repo.read() == before


def test_weight_validation_rejects_nonfinite_values():
    weights = dict(DEFAULT_WEIGHTS)
    weights["wind"] = float("nan")
    with pytest.raises(ValueError):
        score(seed().shelters[0], weights)


@pytest.mark.parametrize("seed_value", range(8))
def test_varied_capacity_conservation(seed_value):
    import random

    rng = random.Random(seed_value)
    state = seed()
    for w in state.warehouses:
        w.stock = {r: rng.randint(0, 300) for r in RESOURCES}
        w.available = rng.choice([True, True, False])
    for s in state.shelters:
        s.demand = {r: rng.randint(0, 150) for r in RESOURCES}
    plan = allocate(state)
    for r in RESOURCES:
        usable = sum(w.stock[r] for w in state.warehouses if w.available)
        need = sum(s.demand[r] for s in state.shelters)
        actual = sum(m["quantity"] for m in plan["movements"] if m["resource"] == r)
        assert actual == min(usable, need)
        for w in state.warehouses:
            assert sum(
                m["quantity"]
                for m in plan["movements"]
                if m["resource"] == r and m["warehouse_id"] == w.id
            ) <= (w.stock[r] if w.available else 0)
        for s in state.shelters:
            assert (
                sum(
                    m["quantity"]
                    for m in plan["movements"]
                    if m["resource"] == r and m["shelter_id"] == s.id
                )
                <= s.demand[r]
            )


def test_all_warehouses_unavailable():
    state = seed()
    for w in state.warehouses:
        w.available = False
    plan = allocate(state)
    assert plan["movements"] == [] and plan["metrics"]["coverage"] == 0
    assert plan["remaining_inventory"] == {w.id: w.stock for w in state.warehouses}


def test_shelter_population_capacity_validation():
    from pydantic import ValidationError

    state = seed()
    assert len({s.capacity for s in state.shelters}) > 1
    data = state.shelters[0].model_dump()
    data["capacity"] = data["people"] - 1
    with pytest.raises(ValidationError):
        type(state.shelters[0]).model_validate(data)


def test_sqlite_connections_close(tmp_path):
    import sqlite3

    repo = SQLiteRepository(tmp_path / "closed.db")
    with repo.connect() as connection:
        assert connection.execute("SELECT 1").fetchone()[0] == 1
    with pytest.raises(sqlite3.ProgrammingError):
        connection.execute("SELECT 1")


def test_nonfinite_total_weight_rejected():
    with pytest.raises(ValueError):
        score(seed().shelters[0], {k: 1e308 for k in DEFAULT_WEIGHTS})


def test_benchmark_repeatability_and_constraints():
    from benchmarks import benchmarks

    rows = benchmarks()
    assert len(rows) == 10
    assert rows == benchmarks()
    assert {r["scenario"] for r in rows} == {
        "normal_demo",
        "stock_shortage_50pct",
        "cold_wave_minus_8c",
        "demand_plus_50pct",
        "warehouse_w1_unavailable",
    }
