import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { projectZip } from "../lib/studio/package.ts";
import brief from "../starters/intake/app/brief.json" with { type: "json" };

// Keep the fixture outside the library so dependency resolution is independent.
const dir = await mkdtemp(join(tmpdir(), "digital-library-intake-"));
console.log("Temporary test directory", dir);
const archive = join(dir, "client-intake.zip");
await writeFile(archive, await projectZip(brief));
execFileSync("unzip", ["-q", archive], { cwd: dir });
execFileSync("bash", ["setup.sh"], { cwd: dir, stdio: "inherit" });
execFileSync("playwright", ["test", "-c", "intake.config.ts"], {
  stdio: "inherit",
  env: { ...process.env, INTAKE_TEST_DIR: dir },
});
