# WinterGrid

**Every blanket. Every shelter. Every life matters.**

Team Gladiator · WeMakeDevs × AWS Winter Hacks 2026

WinterGrid is a functional humanitarian logistics demonstration for coordinating scarce winter essentials. It combines explainable cold-exposure triage, integer resource allocation, a geographic command centre, isolated scenario simulation, persistent inventory and volunteer dispatch.

> **Synthetic demonstration:** all 12 shelters, four warehouses, two collection points, populations, inventory and initial weather are fictional. Approximate locations are around Gwalior, India. Risk scores are logistics heuristics, not medically validated advice or a guarantee of safety. No AWS resources have been deployed.

## Feature-freeze audit

**Controlled synthetic demo: verified locally. Public production / real relief decisions: NO-GO.** The audit passed 46 backend tests, 6 browser tests, TypeScript/Vite build and SAM lint/build. Real AWS/Amplify deployment, Windows/container execution and live external data remain unverified. No cloud resources were deployed.

Read the [audit and remaining blockers](docs/preproduction-audit.md), [five-scenario numerical benchmark](docs/algorithm-benchmark.md), [complete Windows 11 walkthrough](docs/windows-deployment.md), [configuration reference](docs/required-configuration.md) and [cost assumptions](docs/aws-costs.md).

The optimizer improves pooled risk-weighted coverage in these five synthetic cases but can reduce coverage at particular high-risk shelters: Purani Chhawani receives 24.48% versus baseline 38.81%. Neither transport proxy is a driving route or safety guarantee. Donation/request retries now have bounded same-key replay protection; expired/unkeyed/reloaded uncertain requests still require reconciliation.

## Run locally

Requires Python 3.12, Node.js 22+ and uv. From the repository root:

```bash
uv sync --project backend --frozen
npm ci --prefix frontend
bash scripts/dev.sh
```

For local development, open `http://localhost:5173`. The API runs on port 8004 and Vite proxies `/api` to it. No AWS credentials or external data services are required for synthetic mode. Existing SQLite data is preserved. This local URL is not a shared Cloud preview.

**Windows PowerShell:** use the separate terminal commands in [Local setup](docs/local-setup.md); no virtual environment activation is required.

## What works

- **Command centre:** shelter/population/stock/critical-risk totals, proposed coverage, resource charts, searchable prioritized shelter table and recommendations.
- **Geographic intelligence:** Leaflet map, OpenStreetMap tiles, shelters, warehouses, collection points, risk labels, stocks and proposed delivery connections. Interactive markers remain usable when tile access is blocked.
- **Explainable risk:** six weighted, normalized factors; 0–100 scores; four categories; factor contributions; missing-weather fallback; optional explicit Open-Meteo refresh with source/timestamp.
- **Constrained allocation:** deterministic two-pass integer min-cost flow using NetworkX, coverage floors where feasible, risk/distance trade-offs, stock and request limits, remaining inventory, unmet demand, diagnostic objective, round-robin comparison and CSV proposal export.
- **Scenario simulator:** colder temperatures, increased demand, stock shortages, unavailable warehouses and extra donations; before/after metrics and transfers; no persistence or direct scenario commit.
- **Inventory:** persistent donations, shelter requests, warehouse stock and committed allocation history. Explicit commit regenerates the real plan server-side and uses atomic version protection.
- **Dispatch:** grouped warehouse-to-shelter missions; atomic single claim; pending → claimed → in-transit → delivered. Volunteer names are demonstration coordination labels, not verified identities.
- **AWS packaging:** Mangum Lambda handler, HTTP API Gateway, encrypted/retained DynamoDB with conditional writes and narrow IAM, SAM template, Amplify build specification and manual deployment guide.

## Validation

```bash
(cd backend && uv run --frozen pytest -q)
npm run build --prefix frontend
cd frontend
npx playwright install chromium
npm run test:e2e
```

Browser tests start their own API and Vite instances on 8006/5174 with a fresh temporary database. They do not mutate your development database. On Cloud with system Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium` instead of downloading another browser. GitHub Actions runs backend tests, frontend production build and the browser suite.

Backend coverage includes score boundaries, missing weather, configurable weights, inventory/demand constraints, scarcity, zero stock/demand, deterministic results, coverage floors, scenario isolation, rollback, concurrent commits/claims, API validation/authentication, weather failure/success and DynamoDB's conditional conflict contract. Browser coverage exercises real persisted changes and delivery workflow, not only page rendering.

## Architecture

React + TypeScript + Vite + Tailwind CSS + Leaflet + Recharts + Lucide → FastAPI/Pydantic → domain risk and min-cost flow services → repository abstraction. SQLite locally; DynamoDB on AWS. See [Architecture and decisions](docs/architecture.md).

A plan is a proposal until committed. Commit atomically reduces warehouse stock and outstanding demand, adds covered units and creates missions. Covered stock includes goods still in transit; confirm dispatch before claiming physical delivery. A stale state version returns 409. The initial dataset has 1,350 resource units against 2,313 outstanding requests, deliberately leaving 963 unmet.

## Deploy manually

Deployment incurs charges and must be explicitly authorized. With SAM CLI, Python 3.12 and GNU Make installed:

```bash
sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1
sam build --template-file infrastructure/template.yaml
sam deploy --guided --template-file .aws-sam/build/template.yaml --stack-name wintergrid-demo --region ap-south-1 --capabilities CAPABILITY_IAM --resolve-s3
```

Supply the exact Amplify frontend origin and a random operator key through the private NoEcho parameter prompt. Never embed a secret in a frontend environment variable. Use the deployed API output as Amplify's `VITE_API_URL`; use root `amplify.yml` for hosting. Follow [AWS deployment](docs/aws-deployment.md) for authentication, build platform, IAM, costs, post-deployment checks and cleanup. No cloud deployment or paid-resource creation occurs during local setup or CI.

## Documentation

| Guide | Contents |
|---|---|
| [Local setup](docs/local-setup.md) | Linux/macOS, Windows PowerShell, configuration, verification, Cloud startup |
| [Architecture](docs/architecture.md) | Modules, decisions, concurrency, authentication and persistence semantics |
| [Risk methodology](docs/risk-methodology.md) | Formulas, weights, categories, conservative fallback and caveats |
| [Optimization](docs/optimization.md) | Constraints, fairness policy, cost function, baseline and metrics |
| [Demo dataset](docs/demo-data.md) | Fictional sites, counts, reference baskets and stock |
| [API](docs/api.md) | Routes, schemas, errors, commit and dispatch contracts |
| [AWS deployment](docs/aws-deployment.md) | SAM, Lambda/API Gateway/DynamoDB and Amplify, costs and cleanup |
| [Third-party attribution](docs/third-party.md) | Direct dependency licenses, OpenStreetMap and Open-Meteo terms |
| [AI disclosure](docs/ai-disclosure.md) | Codex assistance and human review requirements |
| [Known limitations](docs/limitations.md) | Production gaps and operational guardrails |
| [Three-minute demo](docs/demo-outline.md) | Suggested presentation and interaction sequence |
| [Validation record](docs/validation.md) | Commands actually executed and observed outcomes |

## Important limits

This is a controlled demo, not a field-ready safety system. Missing production capabilities include individual authentication/RBAC, medically/operationally calibrated risk models, vehicle/road routing, verified live shelters, forecast expiry, allocation cancellation and large-scale itemized inventory. DynamoDB uses a bounded single-state aggregate; history eventually requires archiving/migration. No real AWS integration or Windows execution has been claimed. See the full limitations before deployment.

Original project code is MIT-licensed. Dependencies, map data and weather retain their own terms; notably React Leaflet uses Hippocratic-2.1. Review [attribution](docs/third-party.md) before redistribution or production use.
