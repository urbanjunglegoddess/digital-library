import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { northstarProject } from "../lib/studio/northstar.ts";
import { projectZip } from "../lib/studio/package.ts";
import brief from "../starters/intake/app/brief.json" with { type: "json" };

// Keep the fixture outside the library so dependency resolution is independent.
const dir = await mkdtemp(join(tmpdir(), "digital-library-intake-"));
console.log("Temporary test directory", dir);
let archive = join(dir, "client-intake.zip");
if (process.argv.includes("--demo")) {
  // Validate the actual distribution, then test its nested app in isolation.
  const demo = await mkdtemp(join(tmpdir(), "northstar-package-"));
  execFileSync("unzip", ["-q", resolve("dist/northstar-demo.zip")], {
    cwd: demo,
  });
  const names = [
    "START-HERE.md",
    "northstar-project.json",
    "client-intake.zip",
    "case-study.md",
    "handoff.md",
    "proposal.md",
    "sample-work.png",
    "sample-case.png",
  ];
  assert.deepEqual((await readdir(demo)).sort(), names.sort());
  const project = JSON.parse(
    await readFile(join(demo, "northstar-project.json"), "utf8"),
  );
  assert.deepEqual(project, northstarProject());
  assert.deepEqual(project.studio.config, brief);
  for (const name of ["proposal.md", "case-study.md", "handoff.md"]) {
    assert.match(
      await readFile(join(demo, name), "utf8"),
      /synthetic project data/,
    );
  }
  archive = join(demo, "client-intake.zip");
} else {
  await writeFile(archive, await projectZip(brief));
}
execFileSync("unzip", ["-q", archive], { cwd: dir });
assert.deepEqual(
  JSON.parse(await readFile(join(dir, "app/brief.json"), "utf8")),
  brief,
);
// Verify the optional page list also typechecks when the JSON array is empty.
const configPath = join(dir, "app/brief.json");
execFileSync("bash", ["setup.sh"], { cwd: dir, stdio: "inherit" });
execFileSync("playwright", ["test", "-c", "intake.config.ts"], {
  stdio: "inherit",
  env: { ...process.env, INTAKE_TEST_DIR: dir },
});

try {
  await writeFile(configPath, JSON.stringify({ ...brief, pages: [] }));
  execFileSync("npm", ["run", "typecheck"], { cwd: dir, stdio: "inherit" });
} finally {
  await writeFile(configPath, JSON.stringify(brief, null, 2));
}
