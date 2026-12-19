# Feature-freeze pre-production audit

## Verdict

**NO-GO for public production or real humanitarian safety decisions.** The frozen application supports a controlled, fictional local demonstration. It has passing Linux automated checks and a compatible locally built Lambda artifact, but no live AWS/DynamoDB/Amplify deployment, Windows execution or field validation is claimed. A shared operator key and volunteer display names are not individual authentication. Road routing, verified shelter observations, delivery-aware risk calibration, forecast expiry, scale/abuse controls and data-retention operations remain production blockers. They were not added under the feature freeze.

Audit base: merged implementation commit `0aa3dc1` on `Vaibhav-data1/WinterGrid/main`. Changes are confined to confirmed defect fixes, regression checks, reproducible benchmarks, packaging and documentation. The existing algorithms, framework stack, visuals and operational features remain in place. Genuine initial and merged development commits are preserved; no history was rewritten or backdated. Publication branch: `codex/wintergrid-preproduction-audit`.

## Functional source inspection and evidence

| Capability | Inspected implementation and verification | Limits |
|---|---|---|
| Command centre | API-backed summary, risk ranking, resource chart and searchable table; rendered chart bars checked in browser | Counts are fictional and coverage is a proposed allocation |
| Interactive map | Leaflet shelter/warehouse/collection markers, popups, zoom, proposed lines; actual marker popup/zoom exercised with blocked tiles | Real tiles unavailable under current network policy; no live shelters or road routes |
| Explainable risk | Six bounded normalized factors, weighted points/categories, per-shelter breakdown; boundary/missing/nonfinite tests | Heuristic, overlapping scarcity factors, not clinically validated |
| Allocation / baseline | Integer per-category capacity constraints, 25% floor pass, risk-distance costs, risk-unaware round robin; five repeated cases plus varied capacity tests | Not a globally optimal vehicle-routing policy; individual high-risk coverage can decline |
| Scenarios | Deep-copy isolation, cold/demand/stock/unavailability/donation controls and before/after values; API and browser state comparisons | Scenario output cannot be committed directly |
| Inventory / donations | SQLite persistence and ledger; reload, donation delta, replay and concurrent checks | Single aggregate; finite replay retention; no returns/cancellations |
| Allocation commitment | Server recomputation using real-state version; atomic stock/request/mission mutation; stale and concurrent commit checks | Covered stock includes goods still in transit; it is not a delivery guarantee |
| Volunteer dispatch | Pending → claimed → in-transit → delivered; duplicate claim and wrong volunteer rejected; browser reload confirms saved status | Names can be impersonated by a shared-key operator; no real identity verification |
| CSV | Downloaded actual proposal CSV containing real movement rows and schema | Proposal only; no claim of completed deliveries |

No placeholder actions or fabricated live deployment status were found. All initial sites, population, stock and weather are conspicuously synthetic. Live weather source/retrieval timestamp is set only after a successful provider response. Provider failure retains the previous labeled snapshot.

## Confirmed defects fixed

1. **High — duplicate inventory mutation after uncertain response.** Donation/request endpoints previously applied every retry. Added bounded `Idempotency-Key` receipts inside the same SQLite/DynamoDB state transaction and browser reuse of the key for an uncertain identical inventory form. Two concurrent same-key submissions change stock once. Changed-payload reuse returns 409. Retention is the last 100 keyed inventory writes, not forever; unkeyed clients retain explicit legacy add-again semantics. Replay can increment the state version but does not repeat inventory/ledger changes.
2. **High — misleading saved/refreshed success.** A failed post-write dashboard load was swallowed and still produced “Dashboard updated.” The UI now reports “Operation saved, but dashboard refresh failed,” clears the stale working view and directs the operator to reconnect rather than resubmit. Allocation confirmation is also guarded when that state is cleared, avoiding a null-state modal crash.
3. **High — SQLite resource leak under repeated traffic.** A SQLite connection's transaction context does not close the connection. The repository now explicitly closes on success and failure, with transaction rollback preserved and a closure regression test.
4. **High — target-dependent Lambda packaging.** The Makefile previously selected native wheels for its host and copied bytecode caches. It now requires hash-verified binary wheels for CPython 3.12/manylinux2014 x86_64, skips compilation, and excludes source caches. Windows packaging uses SAM's Linux container path; no solver/framework replacement was needed.
5. **Medium — backend hangs/invalid responses and trailing API slash.** Browser requests have a 20-second timeout, readable connection/invalid-response messages, normalized base URL, and no automatic uncertain-write retry. Idempotency keys are retained until a complete success response is parsed.
6. **Medium — non-ASCII authentication / nonfinite input errors.** Operator-key comparison uses bytes to reject unexpected non-ASCII input without a server exception. Validation responses omit raw inputs so NaN/Infinity JSON cannot break error serialization. Configurable weight totals must also be finite.
7. **Truthfulness — risk precedence wording.** The response previously implied higher-risk sites always win when floors are infeasible. It now states that risk and distance jointly decide assignments, matching the unchanged objective. The benchmark report exposes unfavorable shelter-level results.

## Algorithm audit

See [algorithm-benchmark.md](algorithm-benchmark.md) and its [raw JSON](benchmarks.json) for exact numerical results, definitions and adverse outcomes. All five scenarios were repeated exactly, with isolation and hard inventory/request constraints checked. The risk model clamps factors to [0,1], normalizes nonnegative finite weights and reports 0–100; categories are <30 low, <50 moderate, <70 high, ≥70 critical. Missing weather uses documented conservative defaults, not invented forecasts.

The transport network fixes maximum feasible throughput and solves integer min-cost flow in two passes. Unavailable warehouses have no outgoing edges. Each resource category is independent. Current cost is `0.15 × straight-line km − (1 + risk/100)` per unit, rounded/scaled with a stable small tie-breaker. Minimum coverage is floor-rounded and conditional on feasibility; it is not a guarantee that every shelter gets 25%. The mathematical/objective and clinical limitations are disclosed rather than changing the policy during the freeze.

## AWS audit

| Area | Verified locally | Not established / action needed |
|---|---|---|
| SAM | `sam validate --lint` and `sam build` passed | No CloudFormation change set or resource creation executed |
| Runtime/handler | Python 3.12 x86_64; `wintergrid.api.handler`; isolated built package handles HTTP API v2 event with 200 and expected analysis | No real Lambda or Docker-based local emulation executed |
| Dependencies/package | Linux x86_64 binary-only hash-checked wheels; native ELF architecture checked; **44,235,649 bytes uncompressed, 24,546,004 bytes ZIP**, no bytecode files in measured build | Exact package bytes can vary with build metadata; deployed runtime remains manual |
| API Gateway | HTTP API `$default` stage, ANY root/proxy routes, 5 req/s + burst 10, exact HTTPS CORS origin | Best-effort throttles do not cap monthly spend; no edge authorizer/WAF/resource allowlist |
| DynamoDB | Strong reads; conditional initial insert and versioned PutItem; positive/stale-conflict SDK stubs, atomicity reasoning and SQLite concurrency tests | SDK stubs are not a real DynamoDB concurrency test. Full aggregate capped at 380 KB JSON; server limit 400 KB includes overhead |
| Double allocation | Current version required; server recalculates, then all changes share one conditional write | A lost response needs state reconciliation; retrying a stale version correctly fails |
| Double claims | Status/volunteer check in same versioned mutation; concurrent local claims tested | Display names are not authenticated principals; real deployed race test outstanding |
| IAM | Offline expanded SAM role checked: Lambda-only trust, DynamoDB only GetItem/PutItem, exact table ARN and STATE leading key | SAM adds basic CloudWatch logging permissions, which are broader than the one-table data scope; deployer role is separate |
| CORS | Exact configured origin, content-type/operator/idempotency headers; allowed/denied origin API preflight tests | Gateway-plus-app behavior must also be tested from the real Amplify origin; CORS alone is not auth |
| Frontend variables | `VITE_API_URL` is a public build-time URL; key only in memory, never in Vite variables | Owner must set real output URL and rebuild; bootstrap origin must be replaced |
| Region | Guide/build/deploy commands specify **ap-south-1**; Lambda SDK uses runtime region, not a hardcoded other region | Identity Center's SSO region may differ; actual account/region need owner verification |
| Cost | [Explicit demo assumptions and arithmetic](aws-costs.md) | Live Mumbai rates and billing not checked; retained table/PITR/logs/artifacts require cleanup |

The operator key is a NoEcho deployment parameter but ultimately resides in Lambda environment configuration, readable by appropriately privileged AWS administrators. This is not Secrets Manager or automatic rotation. Missing cloud key fails closed for operational routes; public health/schema are still callable and health reads DynamoDB. Public traffic can incur costs even with rejected credentials. Do not call this a public-production security design.

## Resilience evidence

- **Weather unavailable:** backend provider-failure and malformed-response tests preserve state; fresh public Open-Meteo request was rejected by the Cloud proxy (403 CONNECT; no provider response). No live forecast success claimed.
- **Tiles unavailable:** blocked-tile browser test retains interactive markers/popups and zoom; explicit fallback and retry action. A direct tile request was also proxy-denied. No basemap availability claimed.
- **Backend unavailable:** blocked request yields visible connection failure; malformed response is reported; timeout is bounded. Saved-write/read-failure test avoids false success.
- **Invalid input:** normal validation, unknown IDs, negative/zero quantities, NaN/Infinity and malformed idempotency keys return controlled 4xx responses. No user data is echoed into new validation errors.
- **Insufficient inventory:** shortage, zero stock, zero demand and unavailable warehouse tests; no negative inventory or over-demand movements.
- **Repeated requests:** keyed inventory replay and lost-response retry tested; stale plan and repeated mission transitions conflict. No promise of universal exactly-once delivery; expired/unkeyed/reloaded uncertain requests need reconciliation.
- **Concurrent updates:** SQLite serialize-and-rollback tests and two simultaneous claims/commits; DynamoDB contract checks its compare-and-swap. A real deployed concurrency/load test remains unverified.

## Final validation and owner actions

Current Linux audit: **46 backend tests passed; 6 Playwright browser tests passed; TypeScript check, Vite production build, Ruff checks, SAM lint and SAM build passed.** No failed/skipped backend tests. Upstream Starlette/HTTPX and Mangum event-loop deprecation warnings remain. They were not hidden or used to skip checks.

Use [the Windows 11 walkthrough](windows-deployment.md) for exact pinned software, clone/install/start commands, secure SSO, SAM's Windows-compatible container build, private parameters, API discovery, Amplify connection, hosted verification and cleanup. The Windows/container/live-AWS steps are instructions for the owner, not executed audit results. [Required variables](required-configuration.md) distinguishes non-secret URLs from the secret operator key. [Cost assumptions](aws-costs.md) are not a live price quote.

Before a controlled hosted demo: review this PR, run the Windows verification, obtain an approved AWS account/SSO role and cost approval, review current Mumbai pricing, deploy only as an owner action, configure the actual Amplify origin/API URL, test real DynamoDB conflicts/CORS/forecast/tiles, set monitoring/budget alerts, and preserve then remove retained resources afterward. Before real public production: resolve the identity, abuse, model, delivery semantics, weather freshness and data-scale blockers in a separately scoped review.

Recommended three-minute demo: clearly label fictional data → open a risk explanation → compare optimizer/baseline including one losing high-risk shelter → run an isolated cold/demand scenario → record a donation → confirm a plan → claim/start/deliver one mission → state actual deployment status and limitations. Full timing: [demo-outline.md](demo-outline.md).

The offline IAM transform used an in-memory, explicitly nonexistent packaged S3 location because the translator requires packaged CodeUri syntax. No bucket, upload, IAM API call or resource creation occurred; the deployable source template retained its local build path.

Publication preparation inspected all 58 source/documentation/configuration files, including both unchanged dependency lockfiles, the original license, third-party attribution and AI disclosure. Gitleaks 8.30.1 found no secrets in staged changes or existing history. Actual `.env` files, credentials, databases, installed dependencies, bytecode, build outputs and ZIP packages are excluded; `.env.example` remains a sanitized non-secret sample. The benchmark/package JSON files are intentional audit evidence, not deployment artifacts.
