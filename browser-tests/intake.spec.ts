import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
for (const width of [375, 1280])
  test("intake at " + width, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("http://127.0.0.1:3113");
    await expect(page.getByLabel("Your name")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect
      .soft(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]))
      .toEqual([]);
    expect(
      (
        await request.post("http://127.0.0.1:3113/api/intake", { data: {} })
      ).status(),
    ).toBe(422);
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Your name")).toBeFocused();
    await page.getByLabel("Your name").fill("Demo Client");
    await page.getByLabel("Email address").fill("demo@example.org");
    await page
      .getByLabel("Project goals")
      .fill("Measure accessible form completion.");
    await page.getByRole("checkbox").check();
    const submit = page.locator("form button");
    await page.route(
      "**/api/intake",
      (route) => route.fulfill({ status: 503 }),
      { times: 1 },
    );
    await submit.click();
    await expect(page.locator("form").getByRole("alert")).toBeFocused();
    await expect(page.getByLabel("Your name")).toHaveValue("Demo Client");
    const dir = join(process.env.INTAKE_TEST_DIR!, "data");
    const before = await readdir(dir).catch(() => [] as string[]);
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/api/intake"),
    );
    await submit.click();
    const res = await response;
    expect(res.status()).toBe(201);
    await expect(page.getByText("Request received")).toBeFocused();
    const added = (await readdir(dir)).filter((file) => !before.includes(file));
    expect(added).toHaveLength(1);
    const data = JSON.parse(await readFile(join(dir, added[0]), "utf8"));
    expect(data.email).toBe("demo@example.org");
    await page.getByRole("link", { name: "What happens next" }).click();
    await expect(
      page.getByRole("heading", { name: "What happens next" }),
    ).toBeVisible();
    await expect(page.getByRole("listitem")).toHaveCount(3);
    await page.getByRole("link", { name: "Start a request" }).click();
    await expect(page.getByLabel("Your name")).toHaveValue("");
    expect(
      (await request.get("http://127.0.0.1:3113/info/unknown")).status(),
    ).toBe(404);
  });
