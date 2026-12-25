import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSkinTokens, auditTheme, worstRatio, contrast, REQUIRED_TOKENS } from "../lib/theme-audit.ts";
import { ALL_STYLES, STYLE_NAMES } from "../lib/styles.ts";
import { computeLimits, render } from "../scripts/themes.mjs";
import { THEME_LIMITS } from "../lib/theme-limits.ts";

const css = readFileSync("styles/tokens.css", "utf8");
const tokens = parseSkinTokens(css);

test("every registered skin has a full token block, and no block is orphaned", () => {
  assert.deepEqual(Object.keys(tokens).sort(), [...ALL_STYLES].sort());
  for (const k of ALL_STYLES) {
    assert.ok(STYLE_NAMES[k], `${k} has no display name`);
    assert.deepEqual(auditTheme(k, tokens[k]).missing, [], `${k} is missing tokens`);
  }
  assert.equal(REQUIRED_TOKENS.length, 17);
});

test("the database seeds the same skins, names and order as the registry", () => {
  const sql = ["0001_init.sql", "0002_search.sql"].map((f) => readFileSync("supabase/migrations/" + f, "utf8")).join("\n");
  const rows = [...sql.matchAll(/\('([a-z0-9]+)',\s*'([^']+)'(?:,\s*(\d+),\s*(true|false))?\)/g)]
    .filter((m) => m[3]) // the 0002 rows carry sort + is_core and win on conflict
    .map((m) => ({ key: m[1], name: m[2], sort: +m[3], core: m[4] === "true" }));
  assert.deepEqual(rows.map((r) => r.key), [...ALL_STYLES]);
  for (const r of rows) assert.equal(r.name, STYLE_NAMES[r.key], r.key);
  assert.deepEqual(rows.map((r) => r.sort), ALL_STYLES.map((_, i) => i + 1));
  assert.equal(rows.filter((r) => r.core).length, 11);
});

test("contrast maths matches WCAG reference values", () => {
  assert.equal(Math.round(contrast([0, 0, 0, 1], [255, 255, 255, 1]) * 100) / 100, 21);
  assert.equal(worstRatio("#777", "#fff"), 4.48);
  // Translucent white over a dark base is composited, not read as white.
  assert.ok(worstRatio("#000", "rgba(255,255,255,.1)", "#000") < 1.5);
  // A gradient counts its weakest stop.
  assert.equal(worstRatio("#fff", "linear-gradient(#000, #fff)"), 1);
});

test("Skeuomorphism's light card and field carry dark text", () => {
  const a = auditTheme("skeu", tokens.skeu);
  for (const key of ["card", "field"]) assert.ok(a.pairs.find((p) => p.key === key).pass, key);
});

test("labelled limits are current", () => {
  const committed = THEME_LIMITS;
  assert.equal(readFileSync("lib/theme-limits.ts", "utf8"), render(computeLimits(css)), "run: npm run themes -- --write");
  // The house skin and the core text pairs of most skins pass outright.
  assert.equal(committed.ujg, undefined);
  const bodyFails = ALL_STYLES.filter((k) => !auditTheme(k, tokens[k]).pairs[0].pass);
  assert.deepEqual(bodyFails.sort(), ["glass", "liquid"]);
});
