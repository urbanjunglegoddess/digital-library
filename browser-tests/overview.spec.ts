import { test, expect, type Page } from "@playwright/test";

// Roadmap #31 · Center the dashboard on active projects and next actions.
// Acceptance: a new project has useful starting actions; sample and user data
// are unmistakably separate. Checks first visit, no deployments, project
// switch and return after reload.

const note = (page: Page) => page.getByRole("note").filter({ hasText: "Sample data." });
const steps = (page: Page) =>
  page.locator(".en-home .en-card").filter({ has: page.getByRole("heading", { name: "Next steps" }) });

test("first visit opens on the sample project, clearly labelled", async ({ page }) => {
  await page.goto("/");
  await expect(note(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: /Delivery metrics/ })).toContainText("Sample data");
  await expect(steps(page).getByRole("button", { name: "Create your own project" })).toBeVisible();
});

test("a new project starts empty, with starting actions, and survives reload and a switch", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Manage projects" }).click();
  await page.getByPlaceholder("Project name").fill("Acme Site");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.locator(".en-project strong")).toHaveText("Acme Site");

  // No sample labels anywhere on a user project.
  await expect(note(page)).toHaveCount(0);
  await expect(page.locator(".en-sample")).toHaveCount(0);
  const heading = page.getByRole("heading", { name: /Delivery metrics/ });
  await expect(heading).not.toContainText("Sample");

  // No deployments: the overview still offers somewhere to go.
  await expect(page.getByRole("heading", { name: "No deployments in this window" })).toBeVisible();
  const s = steps(page);
  for (const label of ["Review a public page", "Write the client brief", "Add the first requirement"])
    await expect(s.getByRole("link", { name: label })).toBeVisible();
  await expect(s.getByRole("button", { name: "Import deployments" })).toBeVisible();
  await expect(page.getByText("Nothing yet.")).toBeVisible();

  // Starting actions lead where they say.
  await s.getByRole("link", { name: "Review a public page" }).click();
  await expect(page).toHaveURL(/\/engineering\/analyzer$/);

  // Return after reload keeps the project and its home.
  await page.goto("/");
  await page.reload();
  await expect(page.locator(".en-project strong")).toHaveText("Acme Site");
  await expect(s.getByRole("link", { name: "Review a public page" })).toBeVisible();

  // Switching back to the sample brings its label back.
  await page.getByRole("button", { name: "Manage projects" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Orbit Platform/ }).first().click();
  await expect(page.locator(".en-project strong")).toHaveText("Orbit Platform");
  await expect(note(page)).toBeVisible();
});
