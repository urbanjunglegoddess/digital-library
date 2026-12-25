import { test, expect } from "@playwright/test";

// Roadmap #35: lost connectivity, expired sign-in and failed downloads each
// name a recovery action, never read as success, and keep what was entered.

const review = {
  url: "https://example.org/",
  at: new Date().toISOString(),
  bytes: 120,
  scripts: 0,
  images: 0,
  links: 0,
  components: [],
  title: "Recovered",
  findings: [{ area: "Accessibility", label: "Has title", pass: true, evidence: "ok", fix: "none" }],
};

test("Build Hub: offline export keeps the build and retries once reconnected", async ({ page, context }) => {
  await page.goto("/build");
  await page.getByLabel("Build name").fill("Offline build");
  const count = (await page.locator(".bh-stagebar__count").textContent()) ?? "";
  const exportButton = page.getByRole("button", { name: "Export ZIP" });
  await expect(exportButton).toBeEnabled();

  await context.setOffline(true);
  await exportButton.click();
  const alert = page.getByRole("alert").filter({ hasText: "You're offline" });
  await expect(alert).toContainText("Your build is still here. Reconnect, then retry.");
  await expect(page.getByRole("status").filter({ hasText: "Downloaded" })).toHaveCount(0);
  await expect(page.getByLabel("Build name")).toHaveValue("Offline build");
  await expect(page.locator(".bh-stagebar__count")).toHaveText(count);

  await context.setOffline(false);
  const download = page.waitForEvent("download");
  await alert.getByRole("button", { name: "Retry" }).click();
  expect((await download).suggestedFilename()).toMatch(/^components-.+\.zip$/);
  await expect(page.getByRole("status").filter({ hasText: "Downloaded" })).toBeVisible();
});

test("Template Hub: a failed or interrupted download says so and retries", async ({ page }) => {
  const answers: Array<"fail" | "empty" | "pass"> = ["fail", "empty", "pass"];
  await page.route("**/api/templates/export", (route) => {
    const next = answers.shift();
    if (next === "fail") return route.fulfill({ status: 500, body: "boom" });
    if (next === "empty") return route.fulfill({ status: 200, contentType: "application/zip", body: "" });
    return route.continue();
  });
  await page.goto("/templates");
  const status = page.locator(".th-status");
  const alert = status.getByRole("alert");
  await page.getByRole("button", { name: "Export ZIP" }).click();
  await expect(alert).toContainText("failed on the server (HTTP 500). Your template is unchanged. Retry in a moment.");

  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(alert).toContainText("The download was interrupted, so no file was saved.");
  await expect(status).not.toContainText("Downloaded");

  const download = page.waitForEvent("download");
  await alert.getByRole("button", { name: "Retry" }).click();
  await download;
  await expect(status).toContainText("Downloaded components-");
});

test("Template Hub: an expired session keeps the edit and offers sign-in; a failed delete keeps the template", async ({ page }) => {
  const saved = { id: "t1", name: "Saved one", description: "", config: { components: ["button"] } };
  await page.route("**/api/templates**", (route) => {
    const method = route.request().method();
    if (method === "GET") return route.fulfill({ json: { templates: [saved] } });
    if (method === "POST") return route.fulfill({ status: 401, json: { message: "Sign in" } });
    return route.fulfill({ status: 500, json: { message: "Database unavailable" } });
  });
  await page.goto("/templates");
  const name = page.getByLabel("Template name");
  await expect(name).toHaveValue("Saved one");
  await name.fill("Renamed while signed out");

  await page.getByRole("button", { name: "Save", exact: true }).click();
  const alert = page.locator(".th-status").getByRole("alert");
  await expect(alert).toContainText("“Renamed while signed out” is still here, unsaved. Sign in, then retry.");
  await expect(alert.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Ftemplates");
  await expect(name).toHaveValue("Renamed while signed out");
  await expect(page.getByRole("status").filter({ hasText: /^Saved/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Delete template" }).click();
  await expect(alert).toContainText("“Renamed while signed out” is still saved.");
  await expect(page.getByRole("complementary", { name: "Templates" })).toContainText("Renamed while signed out");
});

test("Analyzer: offline analysis keeps the URL and earlier reviews, then retries", async ({ page, context }) => {
  // A routed request is answered even offline, so the mock drops it until
  // the test reconnects.
  let connected = true;
  await page.route("**/api/analyze", (route) =>
    connected ? route.fulfill({ json: review }) : route.abort("internetdisconnected"),
  );
  await page.goto("/engineering/analyzer");
  const field = page.getByLabel("Public website URL");
  await field.fill("https://example.org");

  await context.setOffline(true);
  connected = false;
  await field.press("Enter");
  const alert = page.getByRole("alert").filter({ hasText: "You're offline" });
  await expect(alert).toContainText("Earlier reviews are unchanged. Reconnect, then retry.");
  await expect(field).toHaveValue("https://example.org");

  await context.setOffline(false);
  connected = true;
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByText("Recovered").first()).toBeVisible();
});
