import { test } from "node:test";
import assert from "node:assert/strict";
import { nextActions, recentWork, libraryProgress, isSample } from "../lib/engineering/next-actions.ts";

const blank = { id: "p1", name: "Acme", events: [], notes: {} };
const keys = (p) => nextActions(p).map((a) => a.key);

test("a new project gets starting actions, and no sample prompt", () => {
  assert.deepEqual(keys(blank), ["review", "brief", "work", "deploys"]);
  assert.equal(isSample(blank), false);
  assert.deepEqual(recentWork(blank), []);
});

test("the sample project leads with creating your own", () => {
  assert.equal(keys({ ...blank, id: "example" })[0], "own");
  assert.equal(keys({ ...blank, synthetic: true })[0], "own");
  assert.ok(nextActions({ ...blank, id: "example" }).length <= 4);
});

test("actions follow what the project holds", () => {
  const site = {
    url: "https://example.com/",
    at: "2026-12-20T10:00:00.000Z",
    title: "Example",
    bytes: 1, scripts: 0, images: 0, links: 0,
    components: ["accordion"],
    findings: [
      { area: "a", label: "x", pass: false, evidence: "", fix: "" },
      { area: "a", label: "y", pass: false, evidence: "", fix: "" },
      { area: "a", label: "z", pass: true, evidence: "", fix: "" },
    ],
  };
  const item = (status) => ({ id: status, requirement: "R " + status, acceptance: "a", decision: "", evidence: "e", skill: "Frontend", status, due: "", release: "" });
  const p = {
    ...blank,
    sites: [site],
    work: [item("Blocked"), item("Verified")],
    events: [{ id: "d1", service: "web", change: "Ship", time: "2026-12-21T00:00:00.000Z", lead: 1, recovery: null }],
  };
  const actions = nextActions(p);
  assert.deepEqual(actions.map((a) => a.key), ["fix", "component", "brief", "blocked"]);
  assert.equal(actions[0].label, "Fix 2 findings on Example");
  assert.equal(actions[1].href, "/knowledge/accordion");
  assert.equal(actions[3].label, "Unblock 1 requirement");
  assert.deepEqual(recentWork(p).map((r) => r.key), ["site", "work", "deploy"]);
  assert.equal(recentWork(p)[1].detail, "1 of 2 requirements verified");

  const lib = libraryProgress(p, [
    { href: "/knowledge/accordion", group: "Component" },
    { href: "/knowledge/tabs", group: "Component" },
    { href: "/dictionary/aria", group: "Dictionary" },
  ]);
  assert.deepEqual(lib, { components: 2, terms: 1, playbooks: 0, used: ["accordion"] });
});
