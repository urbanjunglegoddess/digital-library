import { test, expect } from "@playwright/test";

test("save evidence and review a portfolio download", async ({ page }) => {
  await page.goto("/engineering/work");
  await page.getByRole("button", { name: "Manage projects" }).click();
  await page.getByPlaceholder("Project name").fill("Private Client");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByText("Add requirement").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Requirement", { exact: true }).fill("Keyboard flow");
  await dialog.getByLabel("Acceptance criteria").fill("Test invalid form");
  await dialog.getByLabel("Status").selectOption("Verified");
  await dialog.getByText("Save requirement").click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("Test run or evidence").fill("Run 403");
  await dialog.getByText("Save requirement").click();
  await page.getByLabel("Release name").fill("v1");
  await page.getByText("Start release checks").click();
  await expect(page.getByText("1 of 5 verified")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 of 5 verified")).toBeVisible();
  await page.getByRole("link", { name: "Client delivery" }).click();
  await page.getByRole("button", { name: "Case study" }).click();
  const button = page.getByText("Download Markdown");
  await expect(button).toBeDisabled();
  await page.getByLabel("Keyboard flow · Verified").check();
  await page
    .getByRole("textbox", { name: "Problem", exact: true })
    .fill("Acme needs accessible forms");
  await page.getByLabel(/Hide exact names/).fill("Acme");
  await expect(page.locator("pre")).toContainText("Run 403");
  await expect(page.locator("pre")).not.toContainText("Acme");
  await expect(page.locator("pre")).not.toContainText("Private Client");
  await page.getByLabel(/I reviewed/).check();
  const dl = page.waitForEvent("download");
  await button.click();
  expect((await dl).suggestedFilename()).toEqual("case-study.md");
  await page
    .getByRole("textbox", { name: "Problem", exact: true })
    .fill("Revised");
  await expect(button).toBeDisabled();
});

test("anonymous previews work while private endpoints require sign-in", async ({
  request,
  page,
}) => {
  for (const path of ["/api/projects", "/api/projects/export"])
    expect((await request.post(path, { data: {} })).status()).toBe(401);
  expect((await request.get("/api/projects")).status()).toBe(401);
  await page.goto("/engineering/studio");
  await page.getByLabel("Organization").fill("Studio demo");
  await page.getByRole("button", { name: "Export Next.js project" }).click();
  // Signed out: the export did not happen, the settings stay, and the
  // recovery is a sign-in link that comes back here (#35).
  const alert = page.getByRole("alert").filter({ hasText: /signed out/ });
  await expect(alert).toContainText("Your settings are still here");
  await expect(alert.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/login?next=%2Fengineering%2Fstudio",
  );
  await expect(page.getByLabel("Organization")).toHaveValue("Studio demo");
  await page.getByLabel("Your name").fill("Demo");
  await page.getByLabel("Email address").fill("demo@example.org");
  await page
    .getByRole("textbox", { name: "Project goals", exact: true })
    .fill("Test an example");
  await page.getByLabel(/I agree/).check();
  await page.getByRole("button", { name: "Test form" }).click();
  await expect(page.getByText("Preview complete")).toBeVisible();
});

test("website findings become traceable requirements", async ({ page }) => {
  await page.route("**/api/analyze", (r) =>
    r.fulfill({
      json: {
        url: "https://example.org/",
        at: "2026-01-01T00:00:00.000Z",
        bytes: 120,
        scripts: 0,
        images: 1,
        links: 0,
        components: [],
        title: "Example",
        findings: [
          {
            area: "Accessibility",
            label: "Missing alt",
            pass: false,
            evidence: "Image 1",
            fix: "Describe the image",
          },
        ],
      },
    }),
  );
  await page.goto("/engineering/analyzer");
  await page.getByLabel("Public website URL").fill("https://example.org");
  await page.getByText("Analyze website", { exact: true }).click();
  await page.getByText("Track this fix").click();
  await page.getByText("View requirement →").click();
  await expect(page.getByText("Describe the image")).toBeVisible();
});

test("mobile workspace stays within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const view of [
    "work",
    "history",
    "client",
    "studio",
    "intelligence",
    "analyzer",
    "playbooks",
    "forecast",
    "calculators",
  ]) {
    await page.goto("/engineering/" + view);
    await expect(
      page.getByRole("button", { name: "Open navigation" }),
    ).toBeVisible();
    expect
      .soft(
        await page.evaluate(() => document.documentElement.scrollWidth),
        view,
      )
      .toBeLessThanOrEqual(360);
  }
});

test("studio keeps page order and rejects duplicate paths", async ({
  page,
}) => {
  await page.goto("/engineering/studio");
  await page.getByRole("button", { name: "Add page" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Page title").fill("Service area");
  await dialog.getByLabel("URL slug").fill("process");
  await dialog.getByLabel("Page content").fill("We work remotely.");
  await dialog.getByText("Save page").click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("URL slug").fill("service-area");
  await dialog.getByText("Save page").click();
  await expect(page.getByText("We work remotely.")).toBeVisible();
  await page.getByRole("button", { name: "Move Service area up" }).click();
  await page.reload();
  const nav = page.getByRole("navigation", { name: "Project information" });
  await expect(nav.getByRole("button").first()).toHaveText("Service area");
  await nav.getByRole("button", { name: "What happens next" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(3);
});

test("Northstar opens locally, preserves the original project and gates site downloads", async ({
  page,
  request,
}) => {
  const res = await request.get("/api/projects/demo", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers().location).toContain("/login?next=/engineering/history");
  await page.goto("/engineering/history");
  await page.getByRole("button", { name: "Open Northstar demo" }).click();
  await expect(
    page.getByText("Northstar Studio (copy)", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Save private revision")).toBeDisabled();
  await page
    .getByRole("link", { name: /Review the sample requirements/ })
    .click();
  await expect(page.getByText("4 of 6 verified")).toBeVisible();
  await page.reload();
  await expect(page.getByText("4 of 6 verified")).toBeVisible();
  await page.getByRole("button", { name: "Manage projects" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Orbit Platform/ })
    .click();
  await expect(page.getByText("0 of 0 verified")).toBeVisible();
});
