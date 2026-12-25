import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PUBLISHED_STATUSES, STATUS_LADDER, isPublished } from "../lib/publication.ts";

/** Roadmap #27: one publication rule, applied identically by the app and by RLS. */
const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");
const sql = readdirSync(join(root, "supabase/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => read(`supabase/migrations/${f}`))
  .join("\n");

test("every RLS status gate equals the app's published statuses", () => {
  const gates = [...sql.matchAll(/status\s+in\s*\(([^)]*)\)/gi)].map((m) =>
    [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]).sort(),
  );
  assert.ok(gates.length >= 3, `expected the component, snippet and reference policies, found ${gates.length}`);
  for (const gate of gates) assert.deepEqual(gate, [...PUBLISHED_STATUSES].sort());
});

test("the status enum and the seed agree with the ladder", () => {
  const enumValues = sql.match(/create type public\.component_status as enum\s*\(([^)]*)\)/i);
  assert.ok(enumValues, "component_status enum not found");
  assert.deepEqual([...enumValues[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]), [...STATUS_LADDER]);
  const seed = read("scripts/seed.mjs").match(/VALID_STATUS = new Set\(\[([^\]]*)\]/);
  assert.deepEqual([...seed[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]), [...STATUS_LADDER]);
});

test("drafts are never published, and nothing re-implements the rule inline", () => {
  assert.equal(isPublished("drafting"), false);
  assert.equal(isPublished("idea"), false);
  assert.equal(isPublished(undefined), false);
  assert.equal(isPublished("built"), true);
  // A hand-written copy of the list would drift; the shared helper is the only source.
  const offenders = [];
  const walk = (dir) => {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(e.name) && p !== "lib/publication.ts") {
        if (/\[\s*"built",\s*"audited",\s*"reusable"\s*\]/.test(read(p))) offenders.push(p);
      }
    }
  };
  ["app", "components", "lib"].forEach(walk);
  assert.deepEqual(offenders, []);
});

test("catalog search runs as the caller, so RLS filters drafts", () => {
  for (const fn of ["search_components", "component_tag_counts"]) {
    const start = sql.indexOf(`create or replace function public.${fn}(`);
    assert.ok(start >= 0, `${fn} not found`);
    const next = sql.indexOf("create or replace function", start + 10);
    const body = sql.slice(start, next === -1 ? undefined : next);
    assert.doesNotMatch(body, /security\s+definer/i, `${fn} must not bypass RLS`);
  }
});
