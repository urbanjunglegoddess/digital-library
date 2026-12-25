import { test } from "node:test";
import assert from "node:assert/strict";
import { findEntries } from "../lib/engineering/find.ts";
import { loadIndex, loadPrivate, INDEX_KEY } from "../lib/search/load.ts";

const rows = [
  { name: "Tabs", href: "/knowledge/tabs", group: "Component", terms: "navigation aria react vue" },
  { name: "Accordion", href: "/knowledge/accordion", group: "Component", terms: "disclosure react svelte" },
  { name: "Accessible name", href: "/dictionary/accessible-name", group: "Dictionary", terms: "aria" },
  { name: "Website Analyzer", href: "/engineering/analyzer", group: "Tool", terms: "engineering analyzer" },
  { name: "signup template", href: "/templates?template=signup", group: "Starter", terms: "template" },
];

test("single words find titles, tags, languages and groups", () => {
  assert.equal(findEntries(rows, "tabs")[0].href, "/knowledge/tabs");
  assert.deepEqual(findEntries(rows, "svelte").map((r) => r.name), ["Accordion"]);
  assert.deepEqual(findEntries(rows, "template").map((r) => r.name), ["signup template"]);
  assert.equal(findEntries(rows, "analyzer")[0].group, "Tool");
  // Name-prefix matches outrank matches elsewhere.
  assert.deepEqual(findEntries(rows, "acc").map((r) => r.name), ["Accordion", "Accessible name"]);
  assert.deepEqual(findEntries(rows, "   "), []);
  assert.deepEqual(findEntries(rows, "zzz"), []);
});

test("searching 10,000 records stays well under a second", () => {
  const big = Array.from({ length: 10_000 }, (_, i) => ({
    name: "Component " + i + (i % 97 === 0 ? " carousel" : ""),
    href: "/knowledge/c" + i,
    group: i % 3 ? "Component" : "Dictionary",
    terms: ["react", "vue", "svelte", "swift", "kotlin"][i % 5] + " tag" + (i % 50),
  }));
  findEntries(big, "warm"); // build the prepared cache once, as the palette does
  for (const q of ["carousel", "react", "tag7", "component 9", "kotlin tag49"]) {
    const t = performance.now();
    const r = findEntries(big, q);
    const ms = performance.now() - t;
    assert.ok(r.length > 0, q);
    assert.ok(ms < 100, `${q} took ${ms.toFixed(1)} ms`);
  }
});

class Mem {
  constructor(v = {}) { this.v = v; }
  getItem(k) { return this.v[k] ?? null; }
  setItem(k, v) { this.v[k] = v; }
}
const ok = (body) => async () => ({ ok: true, status: 200, json: async () => body });
const offline = async () => { throw new TypeError("Failed to fetch"); };

test("the index is saved for offline use and used when the network fails", async () => {
  const store = new Mem();
  const live = await loadIndex(ok({ entries: rows }), store);
  assert.equal(live.source, "network");
  assert.ok(store.getItem(INDEX_KEY));
  const saved = await loadIndex(offline, store);
  assert.equal(saved.source, "saved");
  assert.equal(saved.entries.length, rows.length);
});

test("no network and no saved copy is an error the palette can show", async () => {
  await assert.rejects(loadIndex(offline, new Mem()));
  await assert.rejects(loadIndex(offline, new Mem({ [INDEX_KEY]: "{corrupt" })));
  await assert.rejects(loadIndex(ok({ nope: 1 }), new Mem()));
});

test("private entries are never written to the offline copy", async () => {
  const store = new Mem();
  await loadIndex(ok({ entries: [...rows, { ...rows[0], private: true }] }), store);
  assert.ok(!store.getItem(INDEX_KEY).includes("private"));
});

test("owner records appear only for a signed-in viewer", async () => {
  const signedOut = async (url) => ({ ok: true, json: async () => (url === "/api/auth/me" ? { signed_in: false } : assert.fail("fetched " + url)) });
  assert.deepEqual(await loadPrivate(signedOut), []);
  const signedIn = async (url) => ({
    ok: true,
    json: async () =>
      url === "/api/auth/me" ? { signed_in: true }
      : url === "/api/templates" ? { templates: [{ name: "My landing", description: "hero" }] }
      : { collections: [{ name: "Forms I like" }] },
  });
  const mine = await loadPrivate(signedIn);
  assert.deepEqual(mine.map((m) => [m.name, m.group, m.private]), [
    ["My landing", "Your template", true],
    ["Forms I like", "Your collection", true],
  ]);
});
