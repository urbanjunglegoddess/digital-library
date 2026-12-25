import { test, expect, type Page } from "@playwright/test";

/** Roadmap #28: failed reviews and bad storage never cost saved work. */

const KEY = "dal.engineering.v1";
const review = (title: string) => ({
  url: "https://example.org/",
  at: new Date().toISOString(),
  bytes: 120,
  scripts: 0,
  images: 0,
  links: 0,
  components: [],
  title,
  findings: [{ area: "Accessibility", label: "Has title", pass: true, evidence: "ok", fix: "none" }],
});
const stored = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);
const sitesIn = (raw: string | null) => (JSON.parse(raw ?? "{}").projects ?? []).flatMap((p: { sites?: { title: string }[] }) => (p.sites ?? []).map((s) => s.title));

async function analyze(page: Page) {
  await page.getByLabel("Public website URL").fill("https://example.org");
  await page.getByLabel("Public website URL").press("Enter");
}

test("rejected, malformed and offline reviews leave earlier reviews intact", async ({ page }) => {
  const answers = [
    { json: review("First") },
    { status: 422, json: { error: "Website returned HTTP 404. Try another public page." } },
    { json: { url: "https://example.org/", title: "Truncated" } },
  ];
  await page.route("**/api/analyze", (route) => {
    const next = answers.shift();
    return next ? route.fulfill(next) : route.abort("internetdisconnected");
  });
  await page.goto("/engineering/analyzer");

  await analyze(page);
  await expect.poll(async () => sitesIn(await stored(page))).toEqual(["First"]);
  const saved = await stored(page);

  await analyze(page);
  await expect(page.getByRole("alert").filter({ hasText: /HTTP 404/ })).toBeVisible();
  await analyze(page);
  await expect(page.getByRole("alert").filter({ hasText: /incomplete, so nothing was saved/ })).toBeVisible();
  await analyze(page);
  await expect(page.getByRole("alert").filter({ hasText: /earlier reviews are unchanged/ })).toBeVisible();

  expect(await stored(page)).toBe(saved);
});

test("corrupt saved data is kept for recovery and the workbench still opens", async ({ page }) => {
  await page.addInitScript((k) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem(k, "{corrupt");
      sessionStorage.setItem("seeded", "1");
    }
  }, KEY);
  await page.goto("/");
  await expect(page.getByRole("alert").filter({ hasText: "copy was kept for recovery" })).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k + ".recovery"), KEY)).toBe("{corrupt");
  await expect(page.getByLabel("Public website URL")).toBeVisible();
});

test("a full store keeps the last good save and says so", async ({ page }) => {
  await page.goto("/engineering/analyzer");
  await page.route("**/api/analyze", (route) => route.fulfill({ json: review("Second") }));
  const before = await stored(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === "dal.engineering.v1") throw new DOMException("full", "QuotaExceededError");
      return original.call(this, k, v);
    };
  });
  await analyze(page);
  await expect(page.getByRole("alert").filter({ hasText: "Storage unavailable or full" })).toBeVisible();
  expect(await stored(page)).toBe(before);
});
