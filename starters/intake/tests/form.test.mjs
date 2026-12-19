import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, unlink, rmdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { validate, record } from "../app/api/intake/store.ts";
const input = {
  name: "Demo",
  email: "demo@example.org",
  goals: "Redesign the contact flow",
  consent: "on",
};
test("reject invalid inputs", () => {
  for (const change of [
    { name: " " },
    { email: "invalid" },
    { email: "first@second@example.org" },
    { consent: "" },
    { goals: " " },
    { date: "2030-02-30" },
  ])
    assert.equal(validate({ ...input, ...change }), null);
});
test("save only approved fields", async () => {
  const dir = await mkdtemp(join(tmpdir(), "intake-"));
  const id = await record(dir, validate({ ...input, extra: "ignored" }));
  const file = join(dir, id + ".json");
  const data = JSON.parse(await readFile(file, "utf8"));
  assert.equal(data.name, "Demo");
  assert.equal(data.extra, undefined);
  await unlink(file);
  await rmdir(dir);
});
