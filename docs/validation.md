# Validation record

**Current feature-freeze audit: 46 backend tests and 6 browser tests passed.** See the final audit update below and [preproduction-audit.md](preproduction-audit.md). The initial table and publication record describe the earlier implementation commit.

Validated on Linux x86_64 with Python 3.12.14, Node.js 24.22.3, npm 11.19.1, and the committed dependency lockfiles. This is current-instance evidence; it does not claim Windows execution, publication, or live AWS deployment.

| Check | Result |
|---|---|
| `uv sync --project backend --frozen` | Passed; pinned Python dependencies installed |
| `npm ci --prefix frontend` | Passed; frozen npm lockfile installed |
| `cd backend && uv run --frozen pytest -q` | 37 passed; no failed/skipped tests |
| `npm run build --prefix frontend` | Passed TypeScript check and Vite production build |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run test:e2e --prefix frontend` | 2 passed, desktop operations and mobile layout/navigation |
| `sam validate --lint --template-file infrastructure/template.yaml` | Passed SAM transformation and CloudFormation lint |
| `sam build --template-file infrastructure/template.yaml` | Passed custom Make build with hash-verified production dependencies |
| Built Lambda package imported with `python3 -S` and only artifact PYTHONPATH | API Gateway HTTP API v2 analysis event returned 200 with 12 shelters and valid capacities |
| `bash scripts/dev.sh` | Both required services started; API health and functional proxied analysis passed |
| Frontend on machine non-loopback IP, port 5173 | HTTP 200 with WinterGrid HTML |
| `git diff --check` | Passed |

SAM was installed in `/workspace/.wintergrid/aws-tools` for local validation. Build output was directed outside the checkout to `/workspace/.wintergrid/sam-final`. The exact packaging command was:

```bash
sam build --template-file infrastructure/template.yaml --build-dir /workspace/.wintergrid/sam-final --cache-dir /workspace/.wintergrid/sam-cache
```

The offline CLI used a region-only configuration (no AWS credentials), disabled EC2 metadata discovery/telemetry, and stored SAM metadata under the writable workspace. No AWS resource creation, API Gateway endpoint, DynamoDB table, Amplify app, or S3 upload was performed. Default deployment commands remain documented separately for an authorized account.

## What the tests establish

Backend tests cover risk boundaries and extreme values, nonfinite/invalid weights, missing weather, positive and zero stock/demand, deterministic allocation, coverage floors, all-unavailable warehouses, varied seeded capacity conservation, scenario non-mutation, transactional rollback, concurrent plan commits and mission claims, API validation, protected routes, cloud fail-closed behavior, live-weather adapter parsing/failure handling, population/capacity validation, Lambda event compatibility and DynamoDB conditional conflict/stale-plan rejection using AWS SDK stubs.

The browser suite uses a fresh temporary database and separate ports (8006/5174). It inspects a risk dialog, verifies rendered chart bars, runs a scenario and checks the actual state was unchanged, records a donation and checks persisted stock, confirms a real allocation, claims/starts/delivers a mission, verifies persistence after browser reload, checks mobile navigation/search and asserts no page-level horizontal overflow. No JavaScript page errors occurred in the desktop workflow.

Manual screenshot inspection was performed for desktop and 390px-wide mobile layouts. No formal accessibility audit, stress/load test or deployed cloud concurrency test is claimed.

## Warnings and external limitations

The backend reports two upstream deprecation warnings: Starlette's current HTTPX test-client integration and Mangum's event-loop initialization. They do not fail the executed workflows. Initial Vite bundle-size warnings were resolved by separating map/chart vendor chunks. Test-runner color-environment warnings are cosmetic.

Actual outbound Open-Meteo access was denied by the current Cloud proxy (403 destination restriction). OpenStreetMap tiles could not load in the browser; the map displays an explicit unavailable message and retains interactive location markers. No live forecast or basemap success is claimed. Mocked weather-success tests validate integration logic, not provider reachability.

The configuration draft now includes `api.open-meteo.com` and `tile.openstreetmap.org`, along with tested install/start instructions. A subsequent runtime status check still showed the old policy; draft saving did not apply it. Review and save those environment settings, then publish the environment. After the policy is applied, retry live weather and reload/retry map tiles before claiming those integrations work.

The development app was left with a fresh, unmodified synthetic SQLite dataset. All mutating browser checks used separate test databases.

## Publication audit

Before the publication commit, the complete 50-file repository manifest was inspected. Application source, tests, both dependency lockfiles, the hash-verified Lambda dependency export, tooling pins, CI, SAM/Amplify files and all documentation are included. The original license is retained.

Gitleaks 8.30.1 (release archive SHA-256 verified against the upstream checksum manifest) found no secrets in the staged changes or existing Git history, with redacted output and inline suppression disabled. The only environment sample included is `.env.example`, containing non-secret defaults and comments; actual `.env` files, local overrides, private keys, AWS configuration, databases, dependency directories, build outputs and test/cache artifacts are excluded. Ignore rules were checked against representative local/generated paths.

Final publication checks passed: 37 backend tests, 2 browser tests, TypeScript/Vite production build, Ruff checks, SAM lint/build, documentation link checks and `git diff --cached --check`. No application features were added during publication preparation and no infrastructure was deployed. The previously documented external integration and production limitations still apply.


## Feature-freeze audit update (supersedes earlier test counts)

On `codex/wintergrid-preproduction-audit`, 46 backend tests and 6 browser tests passed, together with explicit TypeScript checks, production Vite build, Ruff, SAM lint/build and isolated built-artifact HTTP API event invocation. Regression tests include keyed/concurrent donation replay, uncertain browser response retries, failed post-write refresh truthfulness, connection closure, nonfinite inputs, CORS and real CSV/map interactions. Original implementation/publication results above describe their earlier commits and remain historical evidence.

The latest package was measured at 44,235,649 uncompressed bytes and 24,546,004 ZIP bytes, with no bytecode artifacts; ELF x86_64 native dependency and Linux CPython 3.12 wheel selection were checked. Measurement details: [lambda-package-audit.json](lambda-package-audit.json). Five repeated deterministic cases: [algorithm-benchmark.md](algorithm-benchmark.md) and [benchmarks.json](benchmarks.json). Fresh weather/tile requests remained proxy-denied (403 CONNECT); provider responses were not obtained.

No Windows execution, Docker/SAM local emulation, real DynamoDB concurrency, deployed Lambda/CORS/Amplify validation, load test or real pricing quote is claimed. See the [full audit](preproduction-audit.md), [Windows owner guide](windows-deployment.md) and [cost assumptions](aws-costs.md).
