# Architecture and decisions

WinterGrid is a controlled, single-network humanitarian logistics demonstration. All initial locations and counts are fictional. No AWS deployment is performed by setup.

```mermaid
flowchart LR
  UI[React / Vite / Tailwind] --> API[FastAPI / Pydantic]
  UI --> OSM[OpenStreetMap tiles]
  API --> Risk[Additive risk model]
  API --> Flow[NetworkX integer min-cost flow]
  API --> Weather[Open-Meteo adapter]
  API --> Repo[Versioned repository]
  Repo --> SQLite[SQLite locally]
  Repo --> Dynamo[DynamoDB on AWS]
  Gateway[API Gateway HTTP API] --> Lambda[Lambda / Mangum]
  Lambda --> API
```

## Module boundaries

- `backend/wintergrid/models.py`: validated domain and request models.
- `demo.py`: deterministic, explicitly synthetic initial state.
- `risk.py`: independent configurable risk scoring, factor breakdowns and missing-weather fallback.
- `optimizer.py`: integer transport optimization and a risk-unaware round-robin baseline.
- `service.py`: orchestration, isolated scenarios and commit semantics.
- `repository.py`: SQLite and DynamoDB implementations of `read()` and `mutate(callback)`.
- `weather.py`: one batched Open-Meteo forecast request, explicit source and retrieval time.
- `api.py`: HTTP contracts, authentication, error translation and Lambda adapter.
- `frontend/src`: typed API boundary and responsive operations views. Frontend state is refreshed from the backend after mutations.

## ADR 1: a small integer transport solver

NetworkX min-cost flow avoids native OR-Tools dependencies for this 12-shelter problem and packages cleanly in Lambda. It solves integer flows exactly for each fixed pass, with explicit capacity constraints. A two-pass fairness policy means the combined procedure is not an unconstrained global optimum. See optimization.md.

## ADR 2: versioned aggregate storage

Each network is one JSON aggregate. SQLite uses `BEGIN IMMEDIATE`; DynamoDB uses strongly consistent reads and `PutItem` conditioned on the prior version. The condition protects **all** warehouse decrements, outstanding-request reductions, allocation records and new missions in one write. The first initializer uses `attribute_not_exists(pk)`. Failed mutations leave no partially decremented inventory.

Donation/request Idempotency-Key receipts are stored in the same aggregate transaction, bounded to the last 100 keyed inventory mutations. A replay returns the saved result without another stock/demand change (state version can still advance); payload/key conflicts return 409. Unkeyed and evicted keys are not protected.

A commit supplies only a version and method. The server regenerates the real-state plan, so clients cannot submit forged movements or persist scenario allocations. After another write, a stale version returns 409. Donations and mission changes may retry on DynamoDB conflicts; plan commits recheck their original version and reject stale plans.

This design is deliberate for the small demo, not a scalable inventory ledger. DynamoDB has a 400 KB item limit; writes are stopped before 380 KB of JSON. A real rollout should migrate to per-warehouse/category inventory, plan and mission items, DynamoDB transactions and bounded/paginated history. Do not silently truncate history.

## ADR 3: resource coverage and delivery

`demand` is the outstanding resource request. `received` is historical **covered/committed** quantity, including resources awaiting delivery. Commit decreases stock and demand immediately, adds covered quantity, and creates missions. Dispatch confirms physical progress separately. Risk therefore reflects committed coverage, not independently verified possession; the UI and documentation disclose this limitation. Mission completion does not decrement stock twice.

## ADR 4: authentication scope

Local mode without a configured key is for loopback/trusted development. DynamoDB mode fails closed if `WINTERGRID_API_KEY` is missing. Protected endpoints require `X-API-Key` when configured. The browser holds the key only in memory and asks for it on connection; no key is embedded in Vite build variables or local storage. The SAM parameter is NoEcho. Health and API schema are public; operational data endpoints are protected.

Shared-key access and volunteer display names are insufficient for an operational NGO system. Production needs individual OIDC/Cognito identity, role checks, real identity-bound mission ownership, auditing, quotas and privacy review. Do not expose unauthenticated local mode to untrusted clients.

## ADR 5: truthful external data

Demo weather stays labeled synthetic until an explicit successful refresh. A failed batched refresh updates nothing and returns 502. An unavailable individual weather reading triggers documented conservative defaults. There is no background polling, fabricated forecast or claim of AWS deployment. OpenStreetMap tiles are optional for local operation; marker geometry and interactive popups remain if tiles cannot load.
