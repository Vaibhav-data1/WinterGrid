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
