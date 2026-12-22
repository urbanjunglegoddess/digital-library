/**
 * Coverage inventory (roadmap #24).
 *
 *   npm run inventory               JSON report on stdout; exit 1 on any error finding
 *   npm run inventory -- --write    also write docs/engineering/inventory.{md,json}
 *
 * INVENTORY_DOCS_DIR points the document scan somewhere else (tests use a fixture).
 */
import { writeFileSync } from "node:fs";
import { COMPOSER_SPECS } from "../lib/composer.ts";
import { ALL_TARGETS } from "../lib/targets.ts";
import { ALL_STYLES } from "../lib/styles.ts";
import { collectInventory, auditInventory, renderMarkdown } from "../lib/inventory.ts";

const facts = collectInventory({
  root: process.cwd(),
  renderers: Object.keys(COMPOSER_SPECS),
  targets: ALL_TARGETS.map((t) => ({ key: t.key, emit: Boolean(t.emit) })),
  styles: ALL_STYLES.length,
  docsDir: process.env.INVENTORY_DOCS_DIR || undefined,
});
const report = auditInventory(facts);
const json = JSON.stringify(report, null, 2);

if (process.argv.includes("--write")) {
  writeFileSync("docs/engineering/inventory.json", json + "\n");
  writeFileSync("docs/engineering/inventory.md", renderMarkdown(facts, report));
}

console.log(json);

const errors = report.findings.filter((f) => f.severity === "error");
for (const e of errors) console.error(`inventory error: ${e.message} (${e.refs.join(", ")}) → #${e.issue}`);
if (errors.length) process.exitCode = 1;
