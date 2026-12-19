# Allocation methodology

For each resource category independently, let integer `x[w,s]` be units moved from warehouse w to shelter s. Capacity constraints are:

- `x[w,s] ≥ 0` and integer.
- `Σ_s x[w,s] ≤ usable_stock[w]`.
- `Σ_w x[w,s] ≤ outstanding_request[s]`.
- An unavailable warehouse has no outgoing edges.

There are no transfers between resource categories. Demand and inventory are always finite nonnegative integers. Geography uses the haversine distance between synthetic coordinates, not a road-routing engine.

## Policy and objective

Maximum possible throughput is fixed to `min(total usable stock, total outstanding demand)` per category. With the complete warehouse-to-shelter graph, any such throughput is feasible.

1. **Coverage floors:** cap each shelter at `min(demand, max(1, floor(0.25 × demand)))` for positive requests, optimizing assignments up to those floors. If stock can cover every floor, all floors are met. If stock is insufficient, floors compete by the same priority-and-distance cost; they are not guaranteed.
2. **Remaining demand:** optimize the remaining stock against the remaining outstanding requests.

Within each pass, minimize integer transport cost equivalent (up to rounding/tie-breaking) to maximizing:

`Σ x[w,s] × (1 + risk[s]/100 − 0.15 × distance_km[w,s])`.

Primary costs are rounded at 1/10,000 precision and scaled by 1,000. A small stable warehouse/shelter index tie-breaker and fixed insertion order ensure repeatable runs for the pinned NetworkX version. The small tie-breaker can affect near-tied solutions; it is not a separate globally lexicographic optimization.

Throughput and floors take precedence over the diagnostic objective. The result is optimal **within each min-cost-flow pass**; it is not a claim of global optimality for the entire multistage policy, vehicle routing, medical outcomes, or the unconstrained objective. A distant high-risk shelter can receive fewer extra units than a nearer shelter because of the distance penalty. Baseline objective values can exceed the fairness-first plan in some scenarios.

## Comparison and metrics

The baseline is deterministic round robin in seed order, giving each shelter one unit per turn from its nearest stocked warehouse. It ignores risk and has identical hard inventory and demand constraints.

- Coverage = allocated units / outstanding requested units × 100.
- Risk-weighted coverage = Σ allocated units × (1 + risk/100) / Σ requested units × (1 + risk/100) × 100.
- Unmet demand is reported in total and by shelter/category.
- Remaining inventory includes unavailable warehouses, which are never used.
- Unit-km = Σ quantity × straight-line distance. This is a model penalty and **not** truck mileage or delivery time.
- Zero demand yields 100% coverage; zero stock with positive demand yields 0%.

Plans are proposals. Only explicit commit changes inventory and creates grouped warehouse/shelter missions. A commit recomputes on the server using the current version; a stale plan returns 409, protecting against double allocation. CSV exports proposals, not delivery records.

Scenarios deep-copy a snapshot. Temperature is reduced, outstanding demand is increased with ceiling rounding, stock shortages are rounded down, specified warehouses are disabled, and donations are added to a selected warehouse. A donation to an unavailable warehouse remains unusable. Actual inventory never changes. Scenario output cannot be sent as a commit payload; real inventory/request changes must be explicitly recorded first.
