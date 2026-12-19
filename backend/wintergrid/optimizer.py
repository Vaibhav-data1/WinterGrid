from math import radians, sin, cos, asin, sqrt, floor
import networkx as nx
from .models import State, RESOURCES
from .risk import score

MIN_COVERAGE = 0.25
DISTANCE_PENALTY = 0.15


def distance(a, b):
    p1, p2 = radians(a.lat), radians(b.lat)
    h = (
        sin((p2 - p1) / 2) ** 2
        + cos(p1) * cos(p2) * sin(radians(b.lon - a.lon) / 2) ** 2
    )
    return 6371 * 2 * asin(sqrt(min(1, h)))


def allocate(state: State, method="optimized"):
    risks = {s.id: score(s)["score"] for s in state.shelters}
    remaining = {w.id: dict(w.stock) for w in state.warehouses}
    unmet = {s.id: dict(s.demand) for s in state.shelters}
    movements = {}
    warehouses = [w for w in state.warehouses if w.available]

    def record(w, s, r, q):
        if q <= 0:
            return
        key = (w.id, s.id, r)
        movements[key] = movements.get(key, 0) + q
        remaining[w.id][r] = remaining[w.id].get(r, 0) - q
        unmet[s.id][r] = unmet[s.id].get(r, 0) - q

    if method == "baseline":
        # Deterministic, risk-unaware round robin; each turn sends one unit.
        for r in RESOURCES:
            while True:
                progress = False
                for s in state.shelters:
                    options = [w for w in warehouses if remaining[w.id].get(r, 0) > 0]
                    if unmet[s.id].get(r, 0) > 0 and options:
                        record(
                            min(options, key=lambda w: (distance(w, s), w.id)), s, r, 1
                        )
                        progress = True
                if not progress:
                    break
    else:
        for r in RESOURCES:
            # First optimize 25% floors, then optimize remaining demand.
            for floor_pass in (True, False):
                caps = {
                    s.id: (
                        min(
                            unmet[s.id].get(r, 0),
                            max(1, floor(s.demand.get(r, 0) * MIN_COVERAGE)),
                        )
                        if floor_pass and s.demand.get(r, 0) > 0
                        else (0 if floor_pass else unmet[s.id].get(r, 0))
                    )
                    for s in state.shelters
                }
                flow = min(
                    sum(remaining[w.id].get(r, 0) for w in warehouses),
                    sum(caps.values()),
                )
                if not flow:
                    continue
                graph = nx.DiGraph()
                graph.add_node("source", demand=-flow)
                graph.add_node("sink", demand=flow)
                for wi, w in enumerate(warehouses):
                    graph.add_edge(
                        "source", w.id, capacity=remaining[w.id].get(r, 0), weight=0
                    )
                    for si, s in enumerate(state.shelters):
                        # Integer primary objective plus stable bounded tie-breaker.
                        cost = round(
                            (
                                DISTANCE_PENALTY * distance(w, s)
                                - (1 + risks[s.id] / 100)
                            )
                            * 10000
                        )
                        graph.add_edge(
                            w.id,
                            s.id,
                            capacity=caps[s.id],
                            weight=cost * 1000 + wi * 20 + si,
                        )
                for s in state.shelters:
                    graph.add_edge(s.id, "sink", capacity=caps[s.id], weight=0)
                result = nx.min_cost_flow(graph)
                for w in warehouses:
                    for s in state.shelters:
                        record(w, s, r, result[w.id].get(s.id, 0))
    by_w = {w.id: w for w in state.warehouses}
    by_s = {s.id: s for s in state.shelters}
    moves = [
        {
            "warehouse_id": w,
            "shelter_id": s,
            "resource": r,
            "quantity": q,
            "distance_km": round(distance(by_w[w], by_s[s]), 3),
        }
        for (w, s, r), q in sorted(movements.items())
    ]
    demand = sum(sum(s.demand.values()) for s in state.shelters)
    allocated = sum(m["quantity"] for m in moves)
    weighted_demand = sum(
        sum(s.demand.values()) * (1 + risks[s.id] / 100) for s in state.shelters
    )
    benefit = sum(m["quantity"] * (1 + risks[m["shelter_id"]] / 100) for m in moves)
    unit_km = sum(m["quantity"] * m["distance_km"] for m in moves)
    return {
        "method": method,
        "version": state.version,
        "movements": moves,
        "remaining_inventory": remaining,
        "unmet_by_shelter": unmet,
        "metrics": {
            "demand": demand,
            "allocated": allocated,
            "unmet": demand - allocated,
            "coverage": round(allocated / demand * 100, 2) if demand else 100.0,
            "risk_weighted_coverage": round(benefit / weighted_demand * 100, 2)
            if weighted_demand
            else 100.0,
            "unit_km": round(unit_km, 2),
        },
        "objective": round(benefit - DISTANCE_PENALTY * unit_km, 3),
        "explanation": (
            "Two-stage integer min-cost flow: prioritize a 25% demand floor (at least one unit) per category where feasible, then maximize risk-weighted satisfaction minus 0.15 per unit-km. All usable stock is considered; risk and distance jointly determine assignments when floors are infeasible."
            if method == "optimized"
            else "Risk-unaware baseline: one unit per shelter per round, supplied by the nearest available warehouse."
        ),
        "distance_note": "Straight-line distances, not driving routes. Unit-km counts each resource unit; it is not vehicle mileage.",
    }
