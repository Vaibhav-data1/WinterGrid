#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
mkdir -p "$root/backend/data"
cleanup() { kill "$api_pid" "$web_pid" 2>/dev/null || true; }
trap cleanup EXIT INT TERM
(cd backend && exec .venv/bin/uvicorn wintergrid.api:app --host 127.0.0.1 --port 8004) &
api_pid=$!
(cd frontend && exec node node_modules/vite/bin/vite.js --host 0.0.0.0 --port 5173 --strictPort) &
web_pid=$!
wait -n "$api_pid" "$web_pid"
