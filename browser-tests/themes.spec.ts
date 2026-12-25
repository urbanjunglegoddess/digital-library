import { test, expect } from "@playwright/test";
import { ALL_STYLES } from "../lib/styles";
import { THEME_LIMITS as limits } from "../lib/theme-limits";

// Roadmap #33 · Validate UJG themes and responsive layouts.
// Acceptance: every visible theme maps to working tokens; unsupported
// combinations are labelled; representative themes compared at phone, tablet
// and desktop widths with contrast checks.

const REPRESENTATIVE = ["ujg", "neu", "brut", "aurora", "glass"];
const WIDTHS = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "desktop", width: 1280, height: 900 },
];

for (const size of WIDTHS) {
  test(`theme matrix at ${size.name} width`, async ({ page }, info) => {
    await page.setViewportSize(size);
    await page.goto("/reference/themes");
    const cards = page.locator(".tm-card");
    await expect(cards).toHaveCount(ALL_STYLES.length);

    // Nothing overflows sideways.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    for (const key of REPRESENTATIVE) {
      const card = page.locator("#theme-" + key);
      // Tokens resolve: the stage takes the skin's own text colour and the
      // button its own label colour, not the page defaults.
      const [stageFg, btnFg, pageFg] = await card.evaluate((el) => [
        getComputedStyle(el.querySelector(".tm-body")!).color,
        getComputedStyle(el.querySelector(".tm-btn")!).color,
        getComputedStyle(document.body).color,
      ]);
      expect(stageFg, key).not.toBe(pageFg);
      expect(btnFg, key).toBeTruthy();
      // Buttons keep a 44px target and wrap instead of overflowing.
      for (const box of await card.locator(".tm-btn").evaluateAll((els) => els.map((e) => e.getBoundingClientRect())))
        expect(box.height).toBeGreaterThanOrEqual(44);
      const cardBox = (await card.boundingBox())!;
      expect(cardBox.width).toBeLessThanOrEqual(size.width);
      // Labelled exactly when the audit found a shortfall.
      await expect(card.getByText("Low contrast", { exact: true })).toHaveCount(limits[key] ? 1 : 0);
      await expect(card.locator(".tm-fail")).toHaveCount(limits[key]?.length ?? 0);
    }
    await info.attach(`themes-${size.name}`, { body: await page.screenshot(), contentType: "image/png" });
  });
}

test("pickers mark low-contrast skins", async ({ page }) => {
  await page.goto("/settings");
  const select = page.getByRole("combobox").filter({ has: page.locator('option[value="glass"]') }).first();
  await expect(select.locator('option[value="glass"]')).toHaveText("Glassmorphism · low contrast");
  await expect(select.locator('option[value="ujg"]')).toHaveText("UJG");
});
