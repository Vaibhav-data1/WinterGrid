# Deterministic algorithm benchmark

Run `uv run --directory backend --frozen python benchmarks.py` from the repository root. Raw results and warehouse/category remaining quantities are in [benchmarks.json](benchmarks.json). The script repeats every scenario, checks exact equality, verifies scenario isolation and verifies every inventory/request capacity. No live weather or operational data is used.

Normal means the unchanged synthetic seed, which is already supply-constrained. Shortage removes 50% of each stock entry with downward rounding (672 units, not 675); cold wave subtracts 8°C; increased demand adds 50% with upward rounding (3,480 units); unavailability disables w1 while retaining its 425 units.

High-risk coverage is pooled allocated/requested resource units for shelters with **pre-allocation score ≥50** (including critical sites) within the same scenario. It is not the share of shelters fully served. The high-risk cohort can change between scenarios. Risk-weighted coverage uses `(1 + score / 100)` per requested unit. Neither measure is a medical outcome.

| Scenario | Method | Allocated / demand | Satisfaction % | Risk-weighted % | High-risk % | Unit-km | Unique one-way legs km | Remaining units |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| normal_demo | optimized | 1350 / 2313 | 58.37 | 58.27 | 57.89 | 2881.22 | 32.134 | 0 |
| normal_demo | baseline | 1350 / 2313 | 58.37 | 57.07 | 54.89 | 4236.12 | 158.666 | 0 |
| stock_shortage_50pct | optimized | 672 / 2313 | 29.05 | 29.13 | 29.60 | 1595.10 | 42.246 | 0 |
| stock_shortage_50pct | baseline | 672 / 2313 | 29.05 | 27.95 | 25.01 | 1874.25 | 163.372 | 0 |
| cold_wave_minus_8c | optimized | 1350 / 2313 | 58.37 | 58.38 | 59.72 | 2881.22 | 32.134 | 0 |
| cold_wave_minus_8c | baseline | 1350 / 2313 | 58.37 | 57.31 | 56.85 | 4236.12 | 158.666 | 0 |
| demand_plus_50pct | optimized | 1350 / 3480 | 38.79 | 38.72 | 39.55 | 2779.17 | 32.103 | 0 |
| demand_plus_50pct | baseline | 1350 / 3480 | 38.79 | 37.67 | 34.43 | 3944.79 | 162.472 | 0 |
| warehouse_w1_unavailable | optimized | 925 / 2313 | 39.99 | 40.09 | 41.45 | 2222.67 | 35.267 | 425 |
| warehouse_w1_unavailable | baseline | 925 / 2313 | 39.99 | 38.74 | 35.69 | 3083.13 | 118.008 | 425 |

## Unfavorable results and interpretation

- Total satisfaction is identical between methods in every case: they distribute the same usable units. Do not claim an increase in total resources or throughput.
- Pooled risk-weighted coverage improves by about 1.05–1.35 percentage points in these five synthetic cases. This is not proof of universal superiority or clinical benefit.
- Individual high-risk sites can do worse. In the normal case, **Purani Chhawani camp (score 78.71) receives 24.48% optimized coverage versus 38.81% baseline**. Gole Ka Mandir receives 61.17% versus 64.08%; Bahodapur 24.18% versus 72.53%; Tansen Nagar 24.82% versus 89.36%. Distance can outweigh extra risk benefit after the floor pass. This is a policy trade-off requiring humanitarian review before field use.
- The cold-wave case produces the same allocations and transport metrics as normal. Uniform cooling changes scores/weights but does not change the selected flows here. A changing risk-weighted percentage alone does not imply more effective deliveries.
- Remaining w1 stock (425 units) in the unavailability case is unusable, not forgotten or allocated. Remaining quantities are preserved by warehouse/category in the JSON.
- **Unit-km** sums quantity × haversine distance, matching the model penalty. **Unique one-way legs km** counts each warehouse/shelter pair once across categories. Neither is a vehicle route: no road network, capacity, return trip or scheduling is modeled. Actual driving distance and transport costs remain unverified.
- The solver is exact within each integer min-cost-flow pass; the fairness-first two-pass procedure is not an unconstrained global optimum. Rounded 25% floors can yield less than 25% pooled coverage for small requests. No weights or working solver components were replaced in this audit.
