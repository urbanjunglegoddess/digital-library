import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  auditInventory,
  extractHrefs,
  resolves,
  routeOf,
} from "../lib/inventory.ts";

const base = {
  docs: [
    { slug: "button", status: "built", category: "Actions", file: "content/docs/button.mdx" },
    { slug: "card", status: "built", category: "Data Display", file: "content/docs/card.mdx" },
  ],
  terms: [],
  renderers: ["button"],
  targets: [
    { key: "html", emit: true },
    { key: "vue", emit: false },
  ],
  styles: 1,
  pages: [{ file: "app/page.tsx", route: "/", canonical: true, noindex: false }],
  handlers: [],
  migrations: [],
  scripts: [],
  components: [],
  dependencies: {},
  devDependencies: {},
  navLinks: [],
  claims: [],
};
const errors = (r) => r.findings.filter((f) => f.severity === "error").map((f) => f.id);

test("a clean fixture has no errors and counts reference-only docs", () => {
  const r = auditInventory(base);
  assert.deepEqual(errors(r), []);
  assert.deepEqual(r.referenceOnly, ["card"]);
  assert.equal(r.counts.targetsEmitting, 1);
});

test("an unregistered renderer is an error linked to #42", () => {
  const r = auditInventory({ ...base, renderers: ["button", "ghost"] });
  const f = r.findings.find((x) => x.id === "renderer-without-doc:ghost");
  assert.equal(f?.severity, "error");
  assert.equal(f?.issue, 42);
});

test("duplicate slugs, dead nav links and dangling term links are errors", () => {
  const r = auditInventory({
    ...base,
    docs: [...base.docs, { ...base.docs[0], file: "content/docs/button-2.mdx" }],
    navLinks: [{ href: "/nowhere", ref: "components/site/AppShell.tsx:1" }],
    terms: [{ slug: "lcp", related: ["missing"], file: "content/terms/lcp.mdx" }],
  });
  assert.deepEqual(errors(r).sort(), [
    "duplicate-slug:button",
    "nav-dead-link:/nowhere",
    "term-related-missing:lcp->missing",
  ]);
});

test("claims the catalog does not back are reported against #26", () => {
  const r = auditInventory({
    ...base,
    claims: [
      { name: "TARGET_COUNT", value: 12, ref: "app/library/page.tsx:1" },
      { name: "CATEGORY_TOTAL", value: 10, ref: "app/library/page.tsx:2" },
      { name: "AUDITED_COPY", value: 1, ref: "app/library/page.tsx:3" },
    ],
  });
  const ids = r.findings.filter((f) => f.issue === 26).map((f) => f.id).sort();
  assert.deepEqual(ids, ["claim:CATEGORY_TOTAL", "claim:TARGET_COUNT", "claim:audited"]);
});

test("routes, hrefs and dynamic segments resolve", () => {
  assert.equal(routeOf("app/(auth)/login/page.tsx"), "/login");
  assert.equal(routeOf("app/page.tsx"), "/");
  assert.ok(resolves("/engineering/analyzer", ["/", "/engineering/[view]"]));
  assert.ok(!resolves("/engineering/a/b", ["/engineering/[view]"]));
  assert.deepEqual(extractHrefs('x\n<Link href="/a">\n{ href: "/b#c" }', "f.tsx"), [
    { href: "/a", ref: "f.tsx:2" },
    { href: "/b", ref: "f.tsx:3" },
  ]);
});

test("the CLI exits 1 when a registered renderer loses its document", () => {
  const dir = mkdtempSync(join(tmpdir(), "inventory-"));
  try {
    cpSync("content/docs", dir, { recursive: true });
    rmSync(join(dir, "button.mdx"));
    const run = spawnSync(process.execPath, ["--import", "tsx", "scripts/inventory.mjs"], {
      env: { ...process.env, INVENTORY_DOCS_DIR: dir },
      encoding: "utf8",
    });
    assert.equal(run.status, 1, run.stderr);
    assert.match(run.stderr, /Renderer "button" is registered/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the real checkout passes the inventory", () => {
  const run = spawnSync(process.execPath, ["--import", "tsx", "scripts/inventory.mjs"], {
    encoding: "utf8",
  });
  assert.equal(run.status, 0, run.stderr);
});
