import { test } from "node:test";
import assert from "node:assert/strict";
import { clientText, competencies } from "../lib/engineering/client.ts";
const testItem = {
  status: "Verified",
  requirement: "Keyboard flow",
  evidence: "Run 23",
  id: "task",
  skill: "Accessibility",
};
const project = {
  id: "p",
  name: "Private name",
  notes: { Internal: ["confidential"] },
  work: [
    testItem,
    { ...testItem, id: "second" },
    { ...testItem, status: "Blocked", id: "pending", evidence: "private test" },
  ],
};
test("only selected records appear in client output", () => {
  const draft = clientText(
    project,
    "Proposal",
    ["Acme demo@example.com https://example.net?id=private"],
    [],
    "Acme",
  );
  assert.doesNotMatch(
    draft,
    /Private|confidential|Run 23|Acme|example|private test/,
  );
  assert.match(
    clientText(project, "Handoff", [], ["task"], ""),
    /1 open check\(s\), including 1 blocked/,
  );
  assert.doesNotMatch(
    clientText(project, "Case study", ["", "", "", "success"], [], ""),
    /success/,
  );
  assert.match(
    clientText(project, "Case study", ["", "", "", "success"], ["task"], ""),
    /Run 23/,
  );
});
test("skills exclude sample data, repeated proof and unverified work", () => {
  assert.equal(competencies(project)[0].proof.length, 1);
  assert.equal(competencies({ ...project, id: "example" })[0].proof.length, 0);
  assert.equal(
    competencies({ ...project, synthetic: true })[0].proof.length,
    0,
  );
});
