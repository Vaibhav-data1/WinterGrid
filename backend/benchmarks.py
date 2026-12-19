"""Deterministic synthetic audit. Run: uv run --directory backend python benchmarks.py."""

import json
from wintergrid.demo import seed
from wintergrid.models import Scenario, State
from wintergrid.service import simulate

CASES = {
    "normal_demo": {},
    "stock_shortage_50pct": {"shortage_pct": 50},
    "cold_wave_minus_8c": {"temperature_drop": 8},
    "demand_plus_50pct": {"demand_increase_pct": 50},
    "warehouse_w1_unavailable": {"unavailable_warehouses": ["w1"]},
}


def benchmarks():
    original = seed()
    before = original.model_dump_json()
    rows = []
    for name, params in CASES.items():
        first = simulate(original, Scenario(**params))["after"]
        assert first == simulate(original, Scenario(**params))["after"]
        assert original.model_dump_json() == before
        state = State.model_validate(first["state"])
        high = {r["shelter_id"] for r in first["risks"] if r["score"] >= 50}
        high_demand = sum(
            sum(s.demand.values()) for s in state.shelters if s.id in high
        )
        for method in ("plan", "baseline"):
            plan = first[method]
            movements = plan["movements"]
            for w in state.warehouses:
                for resource, available in w.stock.items():
                    used = sum(
                        m["quantity"]
                        for m in movements
                        if m["warehouse_id"] == w.id and m["resource"] == resource
                    )
                    assert used <= (available if w.available else 0)
            for s in state.shelters:
                for resource, demand in s.demand.items():
                    assert (
                        sum(
                            m["quantity"]
                            for m in movements
                            if m["shelter_id"] == s.id and m["resource"] == resource
                        )
                        <= demand
                    )
            high_allocated = sum(
                m["quantity"] for m in movements if m["shelter_id"] in high
            )
            legs = {
                (m["warehouse_id"], m["shelter_id"]): m["distance_km"]
                for m in movements
            }
            rows.append(
                {
                    "scenario": name,
                    "parameters": params,
                    "method": plan["method"],
                    "demand_units": plan["metrics"]["demand"],
                    "allocated_units": plan["metrics"]["allocated"],
                    "demand_satisfaction_pct": plan["metrics"]["coverage"],
                    "risk_weighted_coverage_pct": plan["metrics"][
                        "risk_weighted_coverage"
                    ],
                    "high_risk_shelters": len(high),
                    "high_risk_coverage_pct": round(
                        100 * high_allocated / high_demand, 2
                    )
                    if high_demand
                    else 100,
                    "unit_km": plan["metrics"]["unit_km"],
                    "one_way_unique_leg_km": round(sum(legs.values()), 3),
                    "remaining_inventory_units": sum(
                        sum(v.values()) for v in plan["remaining_inventory"].values()
                    ),
                    "remaining_by_warehouse": plan["remaining_inventory"],
                    "objective": plan["objective"],
                }
            )
    return rows


if __name__ == "__main__":
    print(json.dumps(benchmarks(), indent=2))
