# Cold-exposure prioritization model v1

This transparent heuristic supports logistics triage. It is **not medically validated**, not a diagnosis, and not a guarantee of safety. Operators must verify shelter conditions locally. Population vulnerability counts are synthetic estimates, not personal records.

`score = 100 × Σ(weight_i × normalized_factor_i) / Σ(weights)`

Each factor is clamped to [0, 1]; output is rounded to two decimals. Default weights total 100:

| Factor | Weight | Normalization |
|---|---:|---|
| Forecast minimum temperature | 30 | clamp((15 − minimum °C) / 20) |
| Wind exposure | 10 | clamp(wind km/h / 40) |
| Vulnerable occupant share | 20 | vulnerable / max(people, 1) |
| Shelter protection gap | 15 | 1 − protection (protection is 0–1) |
| Existing coverage gap | 15 | outstanding / (outstanding + covered), zero if no resource need |
| Resource shortage intensity | 10 | clamp(outstanding / max(people × 2.35, 1)) |

The 2.35-unit reference basket is one blanket, 0.55 winter kits and 0.8 food packs per person; category needs are demonstration assumptions. Coverage is an aggregate of unlike units, not a calibrated welfare measure. Coverage gap and shortage intensity overlap and intentionally emphasize scarcity; sensitivity analysis and independent validation are needed for field use.

Categories: low <30; moderate 30–<50; high 50–<70; critical ≥70. Every result exposes the normalized factor, weighted points, maximum points, human-readable statements and missing-weather flag. Rounding individual factors can differ from the overall score by a few hundredths.

If weather is absent or explicitly unavailable, temperature uses 0.75 and wind 0.50. Other observed factors are retained. This is a conservative fallback assumption, **not** a live forecast. If refresh fails, the prior labeled forecast stays intact and the UI shows an error. Forecast retrieval time is shown but automatic expiry is not implemented; operators must refresh and check age before acting.

Configure the model through `score(shelter, weights={...})`; all six keys must be present with nonnegative finite weights and a positive total. `DEFAULT_WEIGHTS` defines the API's model configuration. Changing these defaults is a versioned policy/code change that should be reviewed by domain experts. Weather inputs must remain in °C and km/h.

Committed/covered resources can still be in transit. The model currently treats that coverage as available; confirm mission status before relying on it. It does not model clothing quality, medical status, indoor temperature, delivery latency or safe shelter capacity.
