import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Roadmap #29: each quality gate must actually fail on a broken input. Every
 * fixture runs in isolation (a temp dir or stdin), so nothing broken is ever
 * part of the real typecheck, lint or test run. The inventory gate has its own
 * failing fixture in tests/inventory.test.mjs.
 */
const root = new URL("..", import.meta.url).pathname;
const fixture = (name) => join(root, "tests/fixtures/gates", name);
const bin = (name) => join(root, "node_modules/.bin", name);
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: "utf8", cwd: root, ...opts });

function inTemp(file, as, fn) {
  const dir = mkdtempSync(join(tmpdir(), "dal-gate-"));
  try {
    copyFileSync(fixture(file), join(dir, as));
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("typecheck fails on a type error", () => {
  inTemp("type-error.ts.txt", "broken.ts", (dir) => {
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, noEmit: true }, files: ["broken.ts"] }));
    const r = run(bin("tsc"), ["-p", dir]);
    assert.notEqual(r.status, 0);
    assert.match(r.stdout, /TS2322/);
  });
});

test("lint fails on a rules-of-hooks violation", () => {
  const r = run(bin("eslint"), ["--stdin", "--stdin-filename", "components/__gate__.tsx"], {
    input: readFileSync(fixture("lint-error.tsx.txt"), "utf8"),
    env: { ...process.env, ESLINT_USE_FLAT_CONFIG: "false" },
  });
  assert.notEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /react-hooks\/rules-of-hooks/);
});

test("the test runner fails on a failing test", () => {
  inTemp("failing.test.mjs.txt", "broken.test.mjs", (dir) => {
    // Drop the parent runner's context so the child reports and exits on its own.
    const { NODE_TEST_CONTEXT, ...env } = process.env;
    const r = run(process.execPath, ["--test", join(dir, "broken.test.mjs")], { env });
    assert.notEqual(r.status, 0);
    assert.match(r.stdout, /fail 1/);
  });
});

test("CI runs every gate on pull requests without database secrets", () => {
  const wf = readFileSync(join(root, ".github/workflows/verify.yml"), "utf8");
  assert.match(wf, /pull_request/);
  for (const step of ["npm ci", "npm run inventory", "npm run typecheck", "npm run lint", "npm test", "npm run build", "npm run smoke"])
    assert.ok(wf.includes(`run: ${step}`), `missing gate: ${step}`);
  assert.doesNotMatch(wf, /secrets\./, "PR jobs must not read secrets");
  assert.doesNotMatch(wf, /pull_request_target/, "never run PR code with write tokens");
  const staged = readFileSync(join(root, ".github/workflows/staging-rls.yml"), "utf8");
  assert.match(staged, /workflow_dispatch/);
  assert.doesNotMatch(staged, /pull_request/, "secret-bearing checks stay off PRs");
});
