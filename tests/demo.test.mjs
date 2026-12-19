import test from "node:test";
import assert from "node:assert/strict";
import { northstarProject } from "../lib/studio/northstar.ts";
import { demoZip } from "../lib/studio/demo-package.ts";
import { competencies } from "../lib/engineering/client.ts";
import { projectSchema } from "../lib/engineering/storage.ts";

test("Northstar is an isolated sample and contributes no skill claims", () => {
  const sample = northstarProject();
  assert.equal(sample.synthetic, true);
  assert.deepEqual(projectSchema.parse(sample), sample);
  assert.equal(sample.work.filter((t) => t.status === "Verified").length, 4);
  assert.ok(competencies(sample).every((s) => !s.proof.length));
  sample.studio.config.brand = "Local edit";
  sample.work[0].evidence = "Private note";
  const fresh = northstarProject();
  assert.equal(fresh.studio.config.brand, "Northstar Studio");
  assert.notEqual(fresh.work[0].evidence, "Private note");
});

test("the sample ZIP is reproducible and includes the site and client documents", async () => {
  const bytes = await demoZip();
  assert.ok(bytes.equals(await demoZip()));
  for (const path of [
    "northstar-project.json",
    "client-intake.zip",
    "handoff.md",
    "case-study.md",
    "proposal.md",
    "START-HERE.md",
  ]) {
    assert.ok(bytes.includes(Buffer.from(path)), path);
  }
});
