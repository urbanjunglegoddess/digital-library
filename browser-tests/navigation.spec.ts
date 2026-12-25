import { test, expect, type Page } from "@playwright/test";

// Roadmap #30 · Unify navigation across engineering and library routes.
// Acceptance: analysis → component → playground → back keeps the project;
// reload, Back, direct entry, collapsed rail and small screens all hold.

const project = (page: Page) =>
  page.getByRole("button", { name: "Manage projects" });

async function createProject(page: Page, name: string) {
  await project(page).click();
  await page.getByPlaceholder("Project name").fill(name);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.locator(".en-project strong")).toHaveText(name);
}

test("analysis → component → playground → back keeps the project", async ({
  page,
}) => {
  await page.goto("/engineering/analyzer");
  await createProject(page, "Nav Evidence");

  await page.getByRole("link", { name: "Knowledge Hub" }).first().click();
  await expect(page).toHaveURL(/\/knowledge$/);
  await page.locator(".card").first().click();
  await expect(page).toHaveURL(/\/knowledge\/[\w-]+$/);
  await page.getByText("Open in the Playground").click();
  await expect(page).toHaveURL(/\/workspace/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Workspace");

  // Back three times returns to the analyzer with the same project.
  await page.goBack();
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/engineering\/analyzer$/);
  await expect(page.locator(".en-project strong")).toHaveText("Nav Evidence");

  // Reload and direct entry keep it too.
  await page.reload();
  await expect(page.locator(".en-project strong")).toHaveText("Nav Evidence");
  await page.goto("/");
  await expect(page.locator(".en-project strong")).toHaveText("Nav Evidence");

  // The library rail's Engineering entry returns to the same project.
  await page.goto("/knowledge");
  await page.getByRole("link", { name: /Engineering/ }).first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".en-project strong")).toHaveText("Nav Evidence");
});

test("the same destination has the same label in both shells", async ({
  page,
}) => {
  // The seven hubs (lib/navigation.ts HUB_KEYS) are reachable from both shells.
  const shared = ["Knowledge Hub", "Reference", "Dictionary", "Search", "Template Hub", "Build Hub", "Workspace"];
  await page.goto("/");
  const eng = page.getByRole("navigation", { name: "Engineering" });
  for (const label of [...shared, "Library overview"])
    await expect(eng.getByRole("link", { name: label, exact: true })).toBeVisible();
  await page.goto("/knowledge");
  const rail = page.getByRole("navigation", { name: "Primary" });
  for (const label of [...shared, "Library overview"])
    await expect(rail.getByRole("link", { name: new RegExp(label) })).toBeVisible();
  await expect(rail.getByRole("link", { name: /Library home/ })).toHaveCount(0);
});

test("active state, collapsed rail and preserved URLs", async ({ page }) => {
  await page.goto("/dictionary");
  const rail = page.getByRole("navigation", { name: "Primary" });
  await expect(
    rail.getByRole("link", { name: /Dictionary/ }),
  ).toHaveAttribute("aria-current", "page");

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toBeVisible();
  await expect(
    rail.getByRole("link", { name: /Dictionary/ }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Expand sidebar" }).click();

  for (const old of ["/engineering", "/engineering/overview"]) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/$/);
  }
});

test.describe("small screen", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("tabs and the More sheet reach every surface", async ({ page }) => {
    await page.goto("/knowledge");
    const tabs = page.getByRole("navigation", { name: "Primary (mobile)" });
    await expect(tabs.getByRole("link", { name: "Library" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await tabs.getByRole("button", { name: "More" }).click();
    const sheet = page.getByRole("dialog", { name: "All surfaces" });
    await sheet.getByRole("link", { name: /Reference/ }).click();
    await expect(page).toHaveURL(/\/reference$/);
    await tabs.getByRole("button", { name: "More" }).click();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await tabs.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator(".en-project strong")).toBeVisible();
  });
});
