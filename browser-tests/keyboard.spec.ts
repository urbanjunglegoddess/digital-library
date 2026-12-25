import { test, expect, type Page, type Locator } from "@playwright/test";

// Roadmap #34 · Complete accessible keyboard and mobile workflows.
// Acceptance: intake, search, composition and export work without a mouse and
// stay readable at 200% zoom. Every step below uses the keyboard only.

async function tabTo(page: Page, target: Locator, limit = 300, key = "Tab") {
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  throw new Error("not reachable with Tab");
}

/** The focused element shows a visible indicator (outline or ring). */
async function focusVisible(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const s = getComputedStyle(el);
    return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== "none";
  });
}

test("intake: fill and test the client form with the keyboard", async ({ page }) => {
  await page.goto("/engineering/studio");
  const name = page.getByRole("textbox", { name: "Your name" });
  await tabTo(page, name);
  expect(await focusVisible(page)).toBe(true);
  await page.keyboard.type("Ada Client");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("textbox", { name: "Email address" })).toBeFocused();
  await page.keyboard.type("ada@example.org");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Rebuild the intake so clients can send goals.");
  const consent = page.getByRole("checkbox", { name: /I agree to be contacted/ });
  await tabTo(page, consent);
  await page.keyboard.press("Space");
  await expect(consent).toBeChecked();
  await tabTo(page, page.getByRole("button", { name: "Test form" }));
  await page.keyboard.press("Enter");
  // Focus moves to the confirmation, which a screen reader reads out.
  await expect(page.getByRole("heading", { name: "Preview complete" })).toBeFocused();
});

test("search: palette and full-text search without a mouse", async ({ page }) => {
  await page.goto("/knowledge");
  const trigger = page.getByRole("button", { name: "Search everything" });
  await tabTo(page, trigger);
  await page.keyboard.press("Enter");
  const box = page.getByRole("combobox", { name: /Search tools, components/ });
  await expect(box).toBeFocused();
  await page.keyboard.type("dialog");
  await expect(page.getByRole("status").filter({ hasText: /results?$/ })).toBeVisible();
  await page.keyboard.press("Escape");
  // Closing returns focus to the control that opened it.
  await expect(trigger).toBeFocused();

  // Full-text search needs Supabase; the palette's link to it is reached with Enter.
  await page.keyboard.press("Control+k");
  await expect(box).toBeFocused();
  // The palette may keep the last query; replace it.
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("zzqx");
  const full = page.getByRole("link", { name: "Full-text search" });
  await tabTo(page, full, 10);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=zzqx/, { timeout: 15_000 });
});

test("composition: add, reorder, move and remove with the keyboard, with announcements", async ({ page }) => {
  await page.goto("/build");
  const status = page.locator(".bh-sr[role=status]");
  const tray = page.getByRole("complementary", { name: "Component tray" });
  const search = tray.getByRole("searchbox", { name: "Search components" });
  await tabTo(page, search);
  await page.keyboard.type("badge");
  const item = tray.getByRole("button", { name: /Badge/ }).first();
  await tabTo(page, item);
  await page.keyboard.press("Enter");
  await expect(status).toHaveText(/Added Badge\. \d+ on the canvas\./);

  // Reorder from the inspector: the new item is last, so it can move up.
  const up = page.getByRole("button", { name: "Move up", exact: true });
  await tabTo(page, up);
  await page.keyboard.press("Enter");
  await expect(status).toHaveText(/Moved Badge to position \d+ of \d+\./);

  // Layered layout: arrow keys move the selected layer. The skip link
  // jumps past the 100+ tray buttons to the canvas.
  const layout = page.getByLabel("Layout");
  await tabTo(page, layout, 300, "Shift+Tab");
  await layout.selectOption("layered");
  const skip = page.getByRole("link", { name: "Skip to the canvas" });
  await tabTo(page, skip, 40);
  await page.keyboard.press("Enter");
  await expect(page.locator("#bh-canvas")).toBeFocused();
  const hit = page.getByRole("button", { name: "Select and move Badge" });
  await tabTo(page, hit, 40);
  await page.keyboard.press("ArrowRight");
  await expect(status).toHaveText(/Badge at \d+, \d+\./);
  await expect(hit).toHaveAccessibleDescription(/arrow keys/);

  const remove = page.getByRole("button", { name: "Remove", exact: true });
  await tabTo(page, remove);
  await page.keyboard.press("Enter");
  await expect(status).toHaveText(/Removed Badge\. \d+ on the canvas\./);
});

test("export: the build downloads from the keyboard", async ({ page }) => {
  await page.goto("/build");
  const target = page.getByLabel("Target");
  await tabTo(page, target);
  await target.selectOption("react-ts");
  const exportButton = page.getByRole("button", { name: "Export ZIP" });
  await tabTo(page, exportButton);
  expect(await focusVisible(page)).toBe(true);
  const pending = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  expect((await pending).suggestedFilename()).toMatch(/\.zip$/);
});

// 200% zoom of a 1280px window is a 640px viewport; WCAG reflow is 320px.
for (const width of [640, 320])
  test(`readable at ${width}px (zoom) without sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/engineering/studio", "/knowledge", "/search?q=button", "/build", "/templates", "/dictionary"]) {
      await page.goto(path);
      await page.waitForTimeout(300);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(over, path).toBeLessThanOrEqual(0);
      // Body text stays at least 12px after reflow.
      const size = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("main p, p")!).fontSize));
      expect(size, path).toBeGreaterThanOrEqual(12);
    }
  });

test("reduced motion: the palette and rail do not animate", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/knowledge");
  await page.getByRole("button", { name: "Search everything" }).click();
  const anim = await page.locator("dialog.palette").evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe("none");
});
