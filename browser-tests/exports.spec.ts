import { test, expect, type Page, type Locator } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Roadmap #26: export controls agree with the archive and work from the keyboard. */

/** Press Tab until `target` has focus, proving it is reachable in the tab order. */
async function tabTo(page: Page, target: Locator, limit = 40) {
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Control is not reachable with Tab");
}

/** Download via the keyboard and return the archive's file names and a reader. */
async function downloadWithEnter(page: Page, button: Locator) {
  await tabTo(page, button);
  const pending = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  const download = await pending;
  const dir = mkdtempSync(join(tmpdir(), "dal-ui-export-"));
  const zip = join(dir, "export.zip");
  await download.saveAs(zip);
  const names = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).trim().split("\n");
  const read = (name: string) => execFileSync("unzip", ["-p", zip, name], { encoding: "utf8" });
  return { names, read, cleanup: () => rmSync(dir, { recursive: true, force: true }), download };
}

test("Build Hub: preview, file list and archive agree; unsupported choices explain themselves", async ({
  page,
}) => {
  await page.goto("/build");
  const exportButton = page.getByRole("button", { name: "Export ZIP" });
  const target = page.getByLabel("Target");
  const note = page.locator("#bh-export-note");

  // A target that isn't generated: export off, reason visible and tied to the button.
  await target.focus();
  await target.selectOption("vue");
  await expect(exportButton).toBeDisabled();
  await expect(note).toHaveText(/Vue 3 \(SFC\) is not generated yet/);
  await expect(exportButton).toHaveAttribute("aria-describedby", "bh-export-note");
  const codeToggle = page.getByRole("button", { name: "Code", exact: true });
  // The canvas follows the component tray (one tab stop per component) in tab order.
  await tabTo(page, codeToggle, 250);
  await page.keyboard.press("Enter");
  await expect(page.locator(".bh-code__note")).toHaveText(/not part of any export/);

  // A generated target: the file list, the preview and the archive must match.
  await target.selectOption("react-ts");
  await expect(note).toHaveText(/Downloads 3 components as React \+ TypeScript/);
  const advertised = (await page.locator(".bh-files").innerText()).split(" · ");
  const preview = await page.locator(".bh-code__pre code").innerText();
  const zip = await downloadWithEnter(page, exportButton);
  try {
    expect(zip.names).toEqual(advertised);
    expect(zip.read(advertised[0]).trim()).toBe(preview.trim());
    await expect(page.getByRole("status").filter({ hasText: "Downloaded" })).toBeVisible();
  } finally {
    zip.cleanup();
  }

  // Adding a reference-only component from the keyboard blocks export and says which.
  await page.getByLabel("Search components").fill("Audio");
  const audio = page.locator(".bh-tray__item", { hasText: "Audio" }).first();
  await tabTo(page, audio);
  await page.keyboard.press("Enter");
  await expect(exportButton).toBeDisabled();
  await expect(note).toHaveText("Remove reference-only component to export: Audio.");
});

test("Template Hub: keyboard export downloads what it offers and refuses what it cannot build", async ({
  page,
}) => {
  await page.goto("/templates");
  const exportButton = page.getByRole("button", { name: "Export ZIP" });
  const note = page.locator("#th-export-note");
  await expect(note).toHaveText(/^Downloads 4 components as /);

  const zip = await downloadWithEnter(page, exportButton);
  try {
    expect(zip.names).toHaveLength(4);
    expect(zip.names).toContain("README.md");
    expect(zip.names).toContain("styles/tokens.css");
    await expect(page.locator(".th-status")).toHaveText(/Downloaded components-/);
  } finally {
    zip.cleanup();
  }

  await page.getByLabel("Component to add").selectOption("audio");
  await tabTo(page, page.getByRole("button", { name: "+ Add component" }));
  await page.keyboard.press("Enter");
  await expect(page.locator(".th-part", { hasText: "Audio · reference only" })).toBeVisible();
  await expect(exportButton).toBeDisabled();
  await expect(note).toHaveText("Remove reference-only component to export: Audio.");
});
