import { test, expect } from "@playwright/test";

test("operator can inspect risk, isolate a scenario, record stock, commit and deliver", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByText("Shelter overview", { exact: true }),
  ).toBeVisible();
  const initial = await (await request.get("/api/analysis")).json();
  expect(initial.state.shelters).toHaveLength(12);
  expect(initial.summary.unmet).toBeGreaterThan(0);
  // The resource chart must contain rendered bars, not just axes.
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Purani Chhawani camp", exact: false })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("What drives this score")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page
    .getByRole("button", { name: "Scenario simulator", exact: true })
    .click();
  await page.getByRole("button", { name: "Run scenario", exact: true }).click();
  await expect(
    page.getByText("SIMULATION ONLY · NOT SAVED", { exact: false }),
  ).toBeVisible();
  expect((await (await request.get("/api/analysis")).json()).state).toEqual(
    initial.state,
  );
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await page
    .getByRole("button", { name: "Record donation", exact: true })
    .click();
  await expect(
    page.getByText("Operation saved. Dashboard updated.", { exact: true }),
  ).toBeVisible();
  const donated = await (await request.get("/api/analysis")).json();
  expect(donated.state.warehouses[0].stock.blankets).toBe(
    initial.state.warehouses[0].stock.blankets + 25,
  );
  await page
    .getByRole("button", { name: "Resource allocation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Commit & create missions", exact: true })
    .click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page
    .getByRole("button", { name: "Confirm allocation", exact: false })
    .click();
  await expect(
    page.getByRole("heading", { name: "Volunteer dispatch", exact: true }),
  ).toBeVisible();
  await page
    .getByPlaceholder("Your name to claim a mission")
    .fill("Demo volunteer");
  await page
    .getByRole("button", { name: "Claim mission", exact: false })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Start delivery", exact: false })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Mark delivered", exact: false })
    .first()
    .click();
  await expect(
    page.getByText("Delivered", { exact: true }).first(),
  ).toBeVisible();
  expect(
    (await (await request.get("/api/analysis")).json()).state.missions[0]
      .status,
  ).toBe("delivered");
  await page.reload();
  await page
    .getByRole("button", { name: "Volunteer dispatch", exact: true })
    .click();
  await expect(
    page.getByText("Delivered", { exact: true }).first(),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile navigation, searchable shelter list and bounded layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByText("Shelter overview", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search shelters").fill("Purani");
  await expect(page.getByText("1 of 12 shelters")).toBeVisible();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page
    .getByRole("button", { name: "Geographic intelligence", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Geographic intelligence", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

// Deterministic failure injection exercises real UI handling without claiming provider availability.
test("backend failure, map outage, and real CSV download", async ({
  page,
  request,
}) => {
  await request.post("/api/donations", {
    data: { warehouse_id: "w1", resource: "blankets", quantity: 25 },
  });
  await page.route("**/api/analysis", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Backend unavailable");
  await page.unroute("**/api/analysis");
  await page.route("**/api/analysis", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<html>wrong API origin</html>",
    }),
  );
  await page.getByRole("button", { name: "Refresh data", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Backend returned an invalid response",
  );
  await page.unroute("**/api/analysis");
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
  );
  await page.getByRole("button", { name: "Refresh data", exact: true }).click();
  await expect(
    page.getByText("Shelter overview", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Basemap unavailable.", { exact: false }),
  ).toBeVisible();
  expect(await page.locator(".leaflet-interactive").count()).toBeGreaterThan(
    12,
  );
  await page
    .locator('path.leaflet-interactive[fill-opacity="0.8"]')
    .first()
    .click();
  await expect(page.locator(".leaflet-popup")).toBeVisible();
  await page.locator(".leaflet-popup-close-button").click();
  await page.locator(".leaflet-control-zoom-in").click();
  await page
    .getByRole("button", { name: "Resource allocation", exact: true })
    .click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const download = await downloaded;
  const { readFileSync } = await import("node:fs");
  const csv = readFileSync((await download.path())!, "utf8");
  expect(csv).toContain(
    "warehouse_id,shelter_id,resource,quantity,straight_line_km",
  );
  expect(csv.split("\n").length).toBeGreaterThan(1);
});

test("saved mutation does not claim a successful refresh when backend read fails", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Shelter overview", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await page.route("**/api/analysis", (route) => route.abort());
  await page
    .getByRole("button", { name: "Record donation", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Operation saved, but dashboard refresh failed",
  );
  await expect(
    page.getByText("Operation saved. Dashboard updated.", { exact: true }),
  ).not.toBeVisible();
});

test("retry after lost donation response reuses request key and does not duplicate stock", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Shelter overview", { exact: true }),
  ).toBeVisible();
  const before = (await (await request.get("/api/analysis")).json()).state;
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  let first = true;
  const keys: (string | undefined)[] = [];
  await page.route("**/api/donations", async (route) => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (first) {
      first = false;
      await route.fetch();
      await route.abort();
    } else await route.continue();
  });
  await page
    .getByRole("button", { name: "Record donation", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "operation outcome is unknown",
  );
  await page
    .getByRole("button", { name: "Record donation", exact: true })
    .click();
  await expect(
    page.getByText("Operation saved. Dashboard updated.", { exact: true }),
  ).toBeVisible();
  const after = (await (await request.get("/api/analysis")).json()).state;
  expect(after.warehouses[0].stock.blankets).toBe(
    before.warehouses[0].stock.blankets + 25,
  );
  expect(after.donations.length).toBe(before.donations.length + 1);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[0]).toBe(keys[1]);
});

test("allocation modal survives a saved commit followed by backend refresh failure", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByText("Shelter overview", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Resource allocation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Commit & create missions", exact: true })
    .click();
  await page.route("**/api/analysis", (route) => route.abort());
  await page
    .getByRole("button", { name: "Confirm allocation", exact: false })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Operation saved, but dashboard refresh failed",
  );
  await expect(page.getByRole("alertdialog")).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
