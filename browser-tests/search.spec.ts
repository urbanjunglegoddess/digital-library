import { test, expect, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import matter from "gray-matter";
import { isPublished } from "../lib/publication";

// Roadmap #32 · Universal search and a keyboard command palette.
// Acceptance: one shortcut reaches results from every hub; empty and
// unavailable states offer recovery; private results respect ownership.

const palette = (page: Page) => page.getByRole("dialog", { name: "Search everything" });
const box = (page: Page) => page.getByRole("combobox", { name: /Search tools, components/ });

async function openPalette(page: Page) {
  // The shortcut is live once the page has hydrated; retry until it is.
  await expect(async () => {
    await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(box(page)).toBeFocused();
}

const HUBS = ["/", "/engineering/analyzer", "/knowledge", "/reference", "/dictionary", "/search", "/templates", "/build", "/workspace"];

test("Ctrl+K reaches the same results from every hub", async ({ page }) => {
  for (const hub of HUBS) {
    await test.step(hub, async () => {
    await page.goto(hub);
    await openPalette(page);
    await box(page).fill("accordion");
    await expect(palette(page).getByRole("option").first()).toContainText("Accordion");
    await page.keyboard.press("Escape");
    await expect(palette(page)).toBeHidden();
    });
  }
});

test("keyboard only: type, arrow, Enter opens the result", async ({ page }) => {
  await page.goto("/dictionary");
  await openPalette(page);
  await box(page).fill("template");
  const options = palette(page).getByRole("option");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(box(page)).toHaveAttribute("aria-activedescendant", (await options.nth(1).getAttribute("id"))!);
  await page.keyboard.press("ArrowUp");
  await box(page).fill("website analyzer");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/engineering\/analyzer$/);
});

test("no results offers full-text search and browsing", async ({ page }) => {
  await page.goto("/knowledge");
  await openPalette(page);
  await box(page).fill("qqqzzz");
  await expect(palette(page).getByRole("status")).toHaveText("No results");
  await expect(palette(page).getByRole("link", { name: "Full-text search" })).toHaveAttribute("href", "/search?q=qqqzzz");
  await expect(palette(page).getByRole("link", { name: "Browse the Knowledge Hub" })).toBeVisible();
});

test("offline uses the saved catalog; with no copy, retry recovers", async ({ page }) => {
  // First load saves a copy.
  await page.goto("/knowledge");
  await openPalette(page);
  await box(page).fill("tabs");
  await expect(palette(page).getByRole("option").first()).toBeVisible();

  // A fresh page with the network refused falls back to the saved copy.
  await page.route("**/search-index.json", (r) => r.abort("internetdisconnected"));
  await page.reload();
  await openPalette(page);
  await expect(palette(page).getByRole("note").filter({ hasText: "Offline" })).toBeVisible();
  await box(page).fill("tabs");
  await expect(palette(page).getByRole("option").first()).toBeVisible();

  // No saved copy at all: an alert with a working retry.
  await page.evaluate(() => localStorage.removeItem("dal.search-index.v1"));
  await page.reload();
  await openPalette(page);
  const alert = palette(page).getByRole("alert");
  await expect(alert).toContainText("Search could not load");
  await page.unroute("**/search-index.json");
  await alert.getByRole("button", { name: "Try again" }).click();
  await box(page).fill("tabs");
  await expect(palette(page).getByRole("option").first()).toBeVisible();
});

test("the public index holds published content only, no owner records", async ({ request }) => {
  const res = await request.get("/search-index.json");
  expect(res.ok()).toBeTruthy();
  const { entries } = (await res.json()) as { entries: { href: string; group: string; private?: boolean }[] };
  const published = new Set(
    readdirSync("content/docs")
      .filter((f) => f.endsWith(".mdx") && !f.startsWith("_"))
      .map((f) => matter(readFileSync("content/docs/" + f, "utf8")).data)
      .filter((d) => isPublished(d.status))
      .map((d) => d.slug as string),
  );
  const indexed = entries.filter((e) => e.group === "Component").map((e) => e.href.replace("/knowledge/", ""));
  expect(new Set(indexed)).toEqual(published);
  expect(entries.some((e) => e.private || e.group.startsWith("Your"))).toBe(false);
});

test("a signed-in viewer also finds their own templates; others do not", async ({ page }) => {
  await page.route("**/api/auth/me", (r) => r.fulfill({ json: { signed_in: true } }));
  await page.route("**/api/templates", (r) => r.fulfill({ json: { templates: [{ name: "Moonlit landing" }] } }));
  await page.route("**/api/collections", (r) => r.fulfill({ json: { collections: [] } }));
  await page.goto("/knowledge");
  await openPalette(page);
  await box(page).fill("moonlit");
  await expect(palette(page).getByRole("option").first()).toContainText("Your template");

  const other = await page.context().browser()!.newPage();
  await other.goto("/knowledge");
  await openPalette(other);
  await other.getByRole("combobox", { name: /Search tools/ }).fill("moonlit");
  await expect(other.getByRole("dialog", { name: "Search everything" }).getByRole("status")).toHaveText("No results");
  await other.close();
});

// Esc then an immediate Ctrl+K used to leave the palette shut: the browser's
// late close event overrode the reopen. Both shells share the palette.
for (const path of ["/knowledge", "/"])
  test(`Esc then Ctrl+K reopens the palette at once on ${path}`, async ({ page }) => {
    await page.goto(path);
    const box = page.getByRole("combobox", { name: /Search tools, components/ });
    await expect(async () => {
      await page.keyboard.press("Control+k");
      await expect(box).toBeFocused({ timeout: 500 });
    }).toPass();
    for (let round = 0; round < 15; round++) {
      await page.keyboard.press("Escape");
      await page.keyboard.press("Control+k");
      await expect(box, `round ${round}`).toBeFocused({ timeout: 2000 });
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog.palette")).not.toHaveAttribute("open");
  });
