import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["/", "/engineering/studio", "/engineering/analyzer", "/engineering/work", "/knowledge", "/knowledge/accordion", "/search?q=button", "/build", "/templates", "/workspace", "/dictionary", "/reference", "/reference/themes", "/library", "/settings"];

for (const path of PAGES)
  test("axe " + path, async ({ page }) => {
    await page.goto(path);
    await page.waitForTimeout(600);
    const r = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .exclude(".tm-stage")
      .analyze();
    expect(r.violations.map((v) => `${v.id} (${v.impact}) ${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
