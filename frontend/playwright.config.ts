import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const db = join(
  mkdtempSync(join(tmpdir(), "wintergrid-e2e-")),
  "state.sqlite3",
);
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:5174",
    headless: true,
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : {},
  },
  webServer: [
    {
      command: `${process.platform === "win32" ? "..\\backend\\.venv\\Scripts\\python.exe" : "../backend/.venv/bin/python"} -m uvicorn wintergrid.api:app --app-dir ../backend --host 127.0.0.1 --port 8006`,
      url: "http://127.0.0.1:8006/api/health",
      reuseExistingServer: false,
      env: {
        WINTERGRID_DB: db,
        WINTERGRID_REPOSITORY: "sqlite",
        WINTERGRID_API_KEY: "",
      },
    },
    {
      command: "npm run dev -- --port 5174 --strictPort",
      url: "http://127.0.0.1:5174",
      reuseExistingServer: false,
      env: { WINTERGRID_BACKEND_URL: "http://127.0.0.1:8006" },
    },
  ],
});
