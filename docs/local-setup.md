# Local development

For a complete beginner on Windows 11, use the [end-to-end Windows walkthrough](windows-deployment.md), including pinned installations and manual AWS cleanup.

Prerequisites: Python 3.12, Node.js 22+ (validated with Node 24), npm, and [uv](https://docs.astral.sh/uv/). Dependencies are pinned in `backend/uv.lock` and `frontend/package-lock.json`. Internet is required for initial installation. After installation, the synthetic local workflow works without AWS or external services; maps and live weather are optional network features.

## Linux / macOS

From the repository root:

```bash
uv sync --project backend --frozen
npm ci --prefix frontend
bash scripts/dev.sh
```

The helper requires Bash 4.3+ (on macOS use a current Bash or the separate terminals below). It starts both services and stops its own children on exit. API: port 8004; frontend: port 5173. To run independently:

```bash
# Terminal 1
cd backend
uv run --frozen uvicorn wintergrid.api:app --host 127.0.0.1 --port 8004
```

```bash
# Terminal 2 (from repository root)
cd frontend
npm run dev -- --port 5173 --strictPort
```

Open `http://localhost:5173` on your own machine. This is a local address, not a shared hosted preview. OpenAPI documentation is at `http://localhost:8004/docs` and `/openapi.json`.

## Windows PowerShell

Install Python 3.12, Node LTS and uv using their official installers. No virtualenv activation or execution-policy change is needed:

```powershell
Set-Location C:\path\to\WinterGrid
uv sync --project backend --frozen
npm ci --prefix frontend
```

Terminal 1:

```powershell
Set-Location C:\path\to\WinterGrid\backend
uv run --frozen uvicorn wintergrid.api:app --host 127.0.0.1 --port 8004
```

Terminal 2:

```powershell
Set-Location C:\path\to\WinterGrid\frontend
npm run dev -- --port 5173 --strictPort
```

Open `http://localhost:5173`. Press Ctrl+C in each terminal to stop. PowerShell validation commands:

```powershell
Set-Location C:\path\to\WinterGrid\backend
uv run --frozen pytest -q
Set-Location ..\frontend
npm run build
npx playwright install chromium
npm run test:e2e
```

## Configuration

No `.env` is required locally. `.env.example` documents available variables, but the backend does not automatically load that file. Export variables in the shell that starts the API:

```bash
export WINTERGRID_DB=./data/another-demo.sqlite3
export WINTERGRID_CORS=http://localhost:5173
# Optional secret, set securely rather than copying a value into source:
# export WINTERGRID_API_KEY=...
```

```powershell
$env:WINTERGRID_DB = '.\data\another-demo.sqlite3'
$env:WINTERGRID_CORS = 'http://localhost:5173'
# Set WINTERGRID_API_KEY through your secure local secret workflow if exposing the API.
```

Default SQLite path is `./data/wintergrid.sqlite3` relative to the backend process directory. Parent directories are created automatically. Data survives process restarts. To start a fresh demo choose a new database path; never delete an existing database without preserving it and getting the owner's approval.

Vite proxies `/api` to `http://127.0.0.1:8004`. For a different backend port set `WINTERGRID_BACKEND_URL` when starting Vite. For a separately hosted API set the public, non-secret `VITE_API_URL` at frontend build time (without trailing slash); the API must allow that frontend's origin. Never put an operator key or AWS secret into a `VITE_*` variable. Enter the operator key in the connection form if the API requests one; the browser keeps it only in memory.

## Verification

```bash
(cd backend && uv run --frozen pytest -q)
npm run build --prefix frontend
# Browser suite starts its own isolated API and Vite servers on 8006 and 5174:
cd frontend
npx playwright install chromium
npm run test:e2e
```

If Chromium is already installed, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its path to avoid downloading another browser (validated with `/usr/bin/chromium` on Cloud).

Useful readiness requests:

```bash
curl -fsS http://127.0.0.1:8004/api/health
curl -fsS http://127.0.0.1:5173/api/analysis
```

An actual analysis response must contain 12 shelters, four warehouses, labeled weather and constrained movements. A listening port alone does not establish readiness. When a key is configured, send `X-API-Key` securely and do not log its value.

## Cloud workspace

Use `/workspace/WinterGrid`; every task already has an isolated environment. Do not create a worktree unless explicitly requested. Saved installation/startup instructions reproduce the local workflow. Follow the platform's authenticated preview controls for remote viewing; do not share localhost URLs as hosted previews. No HTTP portal was provisioned by this implementation.

Outbound requirements are `registry.npmjs.org`, `pypi.org`, `files.pythonhosted.org` (covered by package-manager presets), `api.open-meteo.com` (weather), and `tile.openstreetmap.org` (map tiles). Weather/map domains were saved in the environment draft; saving a draft does not apply the runtime policy. Review and save settings, then publish the environment to retain configuration and prepared files.
