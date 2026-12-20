# API reference

API prefix `/api`. FastAPI serves interactive docs at `/docs` and the full schema at `/openapi.json`. Responses are JSON. When configured, supply `X-API-Key` for all operational endpoints; never log it. Health and schema are public. Validation errors return 422, unknown IDs 404, stale plans/duplicate claims/invalid mission transitions 409, authentication failures 401, provider failures 502, and missing cloud authentication 503.

| Method / route | Body | Response |
|---|---|---|
| GET `/api/health` | none | persistence health and mode |
| GET `/api/analysis` | none | state, risks, proposed plan, baseline, summary, recommendations, synthetic notice |
| POST `/api/scenarios` | scenario below | before/after analysis snapshots, `persisted: false` |
| POST `/api/donations` | `warehouse_id`, `resource`, positive integer `quantity`, optional `donor` | created ledger record (201) |
| POST `/api/requests` | `shelter_id`, `resource`, positive integer `quantity` | updated outstanding requests (201) |
| POST `/api/plans/commit` | `version` integer, `method: optimized` or `baseline` | plan ID, allocated units, missions created, new version |
| PATCH `/api/missions/{id}` | `status`, `volunteer` | mission record |
| POST `/api/weather/refresh` | none | count, source; no changes on failure |

Resource enum: `blankets`, `winter_kits`, `food_packs`. Mutation quantities: 1–100,000. Names are length-limited and never rendered as HTML. Scenario donation quantity may be zero. Shelter and warehouse IDs come from analysis, not user-entered coordinates.

Example isolated scenario:

```json
{
  "temperature_drop": 5,
  "demand_increase_pct": 20,
  "shortage_pct": 10,
  "unavailable_warehouses": ["w1"],
  "donation_resource": "blankets",
  "donation_quantity": 50,
  "donation_warehouse_id": "w2"
}
```

Bounds: temperature drop 0–30°C; demand increase 0–200%; shortage 0–100%; donation quantity 0–100,000. Unknown scenario warehouse IDs fail validation at the domain boundary. A donation greater than zero needs a valid target warehouse. Simulations do not persist or increment the version.

Donation/request callers can send `Idempotency-Key` (8–80 ASCII letters/digits/hyphen/underscore). Matching replays return the original result without changing inventory again; mismatched reuse returns 409. Receipts are retained for the last 100 keyed inventory writes and may advance state version on replay. The browser retains uncertain request keys in memory until a complete success response; a reload loses that memory. See [configuration](required-configuration.md).

A commit contains **no client-supplied movements**. It checks the version, recomputes against real state and atomically applies the constrained plan. Do not automatically retry a stale commit: refresh and let the operator review the new plan. Unkeyed donation/request calls and evicted old keys are not replay-protected; a repeated request can record another contribution/request. An uncertain network response must be reconciled against the ledger/current state before retrying.

Mission transitions: pending → claimed → in-transit → delivered. A pending mission can be claimed once. Subsequent transitions require the same volunteer name. This name-based check is for demonstration, not authentication; an authenticated shared-key operator can impersonate a name. Real systems require server-verified individual identities.

Analysis plans report integer movements, remaining inventory, unmet demand per shelter/category, coverage, risk-weighted coverage, unit-km, objective and explanations. Risk results expose each factor's normalized value, weighted points and weather-source fallback. See methodology documents for assumptions.

Weather refresh is a single batched Open-Meteo call using one forecast day for Asia/Kolkata. It fetches daily minimum temperature and maximum 10m wind speed in default °C/km/h units. The reported timestamp is retrieval time, not a weather-station observation time. Initial forecasts are synthetic. Failed refresh retains prior labeled data; no automatic refresh or staleness expiry exists.
