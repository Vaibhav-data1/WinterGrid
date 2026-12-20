from math import ceil
from uuid import uuid4
from datetime import datetime, timezone
from .models import State, Scenario, Mission
from .risk import score
from .optimizer import allocate
from .repository import Conflict, NotFound


def now():
    return datetime.now(timezone.utc).isoformat()


def analysis(state: State):
    risks = [score(s) for s in state.shelters]
    plan = allocate(state)
    baseline = allocate(state, "baseline")
    top = sorted(risks, key=lambda r: (-r["score"], r["shelter_id"]))
    names = {s.id: s.name for s in state.shelters}
    return {
        "state": state.model_dump(),
        "risks": risks,
        "plan": plan,
        "baseline": baseline,
        "summary": {
            "shelters": len(state.shelters),
            "people": sum(s.people for s in state.shelters),
            "available_stock": sum(
                sum(w.stock.values()) for w in state.warehouses if w.available
            ),
            "critical_shelters": sum(r["category"] == "critical" for r in risks),
            **plan["metrics"],
        },
        "recommendations": [
            {
                "shelter_id": r["shelter_id"],
                "title": f"Prioritize {names[r['shelter_id']]}",
                "detail": f"{r['score']:.0f}/100 exposure risk. Confirm conditions and coordinate outstanding essentials.",
            }
            for r in top[:3]
        ],
        "data_notice": "Fictional demonstration locations, populations and stock near Gwalior, India. Initial weather is synthetic. Not medically validated.",
    }


def simulate(state: State, scenario: Scenario):
    changed = state.model_copy(deep=True)
    unknown = set(scenario.unavailable_warehouses) - {w.id for w in state.warehouses}
    if unknown:
        raise NotFound("Unknown warehouse in scenario")
    for s in changed.shelters:
        if s.weather:
            s.weather.minimum_c = max(
                -90, s.weather.minimum_c - scenario.temperature_drop
            )
        s.demand = {
            r: ceil(q * (1 + scenario.demand_increase_pct / 100))
            for r, q in s.demand.items()
        }
    for w in changed.warehouses:
        w.stock = {
            r: int(q * (1 - scenario.shortage_pct / 100)) for r, q in w.stock.items()
        }
        if w.id in scenario.unavailable_warehouses:
            w.available = False
    if scenario.donation_quantity:
        target = next(
            (w for w in changed.warehouses if w.id == scenario.donation_warehouse_id),
            None,
        )
        if not target:
            raise NotFound("Choose a valid warehouse for the simulated donation")
        target.stock[scenario.donation_resource] = (
            target.stock.get(scenario.donation_resource, 0) + scenario.donation_quantity
        )
    return {
        "before": analysis(state),
        "after": analysis(changed),
        "scenario": scenario.model_dump(),
        "persisted": False,
        "notice": "Simulation only. Actual stock and requests have not changed. Apply real donations or requests through Inventory, then generate a new plan.",
    }


def commit(state: State, version: int, method: str):
    if state.version != version:
        raise Conflict("Plan is stale. Refresh the dashboard and review a new plan.")
    plan = allocate(state, method)
    if not plan["movements"]:
        raise Conflict("No resources can be allocated")
    plan_id = str(uuid4())
    warehouses = {w.id: w for w in state.warehouses}
    shelters = {s.id: s for s in state.shelters}
    groups = {}
    for m in plan["movements"]:
        w, s, r, q = m["warehouse_id"], m["shelter_id"], m["resource"], m["quantity"]
        warehouses[w].stock[r] -= q
        # received means committed/covered stock, including goods still in transit.
        shelters[s].demand[r] -= q
        shelters[s].received[r] = shelters[s].received.get(r, 0) + q
        groups.setdefault((w, s), {})[r] = q
    for (w, s), items in groups.items():
        state.missions.append(
            Mission(
                id=str(uuid4()),
                plan_id=plan_id,
                warehouse_id=w,
                shelter_id=s,
                items=items,
            )
        )
    state.allocations.append(
        {
            "id": plan_id,
            "created_at": now(),
            "method": method,
            "movements": plan["movements"],
            "metrics": plan["metrics"],
        }
    )
    return {
        "plan_id": plan_id,
        "missions_created": len(groups),
        "allocated": plan["metrics"]["allocated"],
        "version": state.version + 1,
    }


def find(items, identity):
    item = next((i for i in items if i.id == identity), None)
    if item is None:
        raise NotFound("Location or mission not found")
    return item


def once(state: State, key: str | None, operation: str, payload: dict, apply):
    """Bounded replay protection, persisted in the same inventory transaction.

    The last 100 keyed inventory mutations are retained; callers must not reuse
    keys for different operations. Unkeyed requests preserve legacy semantics.
    """
    if not key:
        return apply(state)
    receipt = state.mutation_receipts.get(key)
    if receipt:
        if receipt["operation"] != operation or receipt["payload"] != payload:
            raise Conflict("Idempotency key was already used for a different request")
        return receipt["response"]
    result = apply(state)
    state.mutation_receipts[key] = {
        "operation": operation,
        "payload": payload,
        "response": result,
    }
    while len(state.mutation_receipts) > 100:
        del state.mutation_receipts[next(iter(state.mutation_receipts))]
    return result
