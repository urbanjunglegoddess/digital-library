import { test } from "node:test";
import assert from "node:assert/strict";
import { loadStore, saveStore, STORE_KEY, RECOVERY_KEY } from "../lib/engineering/persist.ts";
import { example } from "../lib/engineering/sample.ts";

/** Roadmap #28: corrupt data, full storage and concurrent tabs never lose work. */
class FakeStorage {
  constructor(entries = {}, { quota = Infinity, broken = false } = {}) {
    this.map = new Map(Object.entries(entries));
    this.quota = quota;
    this.broken = broken;
  }
  used() {
    let n = 0;
    for (const [k, v] of this.map) n += k.length + v.length;
    return n;
  }
  getItem(k) {
    if (this.broken) throw new Error("SecurityError");
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    if (this.broken) throw new Error("SecurityError");
    const old = this.map.get(k) ?? "";
    if (this.used() - old.length + v.length + (this.map.has(k) ? 0 : k.length) > this.quota)
      throw Object.assign(new Error("QuotaExceededError"), { name: "QuotaExceededError" });
    this.map.set(k, v);
  }
}
const valid = () => ({ projects: [example()], id: "example", days: 30, end: "" });

test("valid data loads and saves round-trip", () => {
  const s = new FakeStorage({ [STORE_KEY]: JSON.stringify(valid()) });
  const loaded = loadStore(s);
  assert.equal(loaded.warning, "");
  assert.equal(loaded.store.id, "example");
  const next = { ...loaded.store, days: 7 };
  const saved = saveStore(s, next, loaded.raw);
  assert.equal(saved.ok, true);
  assert.equal(JSON.parse(s.getItem(STORE_KEY)).days, 7);
});

test("corrupt JSON and schema-invalid data are set aside before anything is overwritten", () => {
  for (const bad of ["{not json", JSON.stringify({ ...valid(), id: "missing" }), JSON.stringify({ projects: "x" })]) {
    const s = new FakeStorage({ [STORE_KEY]: bad });
    const loaded = loadStore(s);
    assert.equal(loaded.store, null);
    assert.match(loaded.warning, /copy was kept for recovery/);
    assert.equal(s.getItem(RECOVERY_KEY), bad);
    // Fresh work can now be saved; the recovery copy survives.
    assert.equal(saveStore(s, valid(), loaded.raw).ok, true);
    assert.equal(s.getItem(RECOVERY_KEY), bad);
  }
});

test("corrupt data with no room for a copy is left untouched and never overwritten", () => {
  const bad = "{" + "x".repeat(200);
  const s = new FakeStorage({ [STORE_KEY]: bad }, { quota: STORE_KEY.length + bad.length + 5 });
  const loaded = loadStore(s);
  assert.match(loaded.warning, /left untouched/);
  const saved = saveStore(s, valid(), loaded.raw);
  assert.equal(saved.ok, false);
  assert.equal(s.getItem(STORE_KEY), bad);
});

test("a full store keeps the previous save intact and reports it", () => {
  const before = JSON.stringify(valid());
  const s = new FakeStorage({ [STORE_KEY]: before }, { quota: STORE_KEY.length + before.length + 10 });
  const loaded = loadStore(s);
  const bigger = { ...loaded.store, projects: [{ ...loaded.store.projects[0], notes: { x: ["y".repeat(5000)] } }] };
  const saved = saveStore(s, bigger, loaded.raw);
  assert.equal(saved.ok, false);
  assert.match(saved.warning, /full/);
  assert.equal(saved.raw, loaded.raw, "the tab still knows the stored value, so a later smaller save works");
  assert.equal(s.getItem(STORE_KEY), before);
  assert.equal(saveStore(s, { ...loaded.store, days: 14 }, saved.raw).ok, true);
});

test("another tab's save is never overwritten", () => {
  const s = new FakeStorage({ [STORE_KEY]: JSON.stringify(valid()) });
  const tabA = loadStore(s);
  const tabB = loadStore(s);
  assert.equal(saveStore(s, { ...tabB.store, days: 90 }, tabB.raw).ok, true);
  const stale = saveStore(s, { ...tabA.store, days: 7 }, tabA.raw);
  assert.equal(stale.ok, false);
  assert.match(stale.warning, /another tab/);
  assert.equal(JSON.parse(s.getItem(STORE_KEY)).days, 90);
});

test("blocked storage (privacy mode) never throws", () => {
  const s = new FakeStorage({}, { broken: true });
  const loaded = loadStore(s);
  assert.match(loaded.warning, /Could not read browser storage/);
  assert.equal(saveStore(s, valid(), loaded.raw).ok, false);
});
