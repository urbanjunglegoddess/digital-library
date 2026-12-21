import { test, expect } from "@playwright/test";
test("navigate and download component code", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Public website URL")).toHaveCount(1);
  await page.getByRole("link", { name: "Build Hub" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export ZIP" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.zip$/);
});
