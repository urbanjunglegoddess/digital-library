import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { archiveEntries, composition, ExportError } from "../lib/export.ts";
import { fileList, generate } from "../components/build/generate.ts";
import { exportReadiness } from "../lib/capabilities.ts";
import { COMPOSER_SPECS } from "../lib/composer.ts";

const live = Object.keys(COMPOSER_SPECS);
// "audio" is a published document without a renderer (reference-only).
const published = new Set([...live, "audio"]);
const SPECIAL = '<a> " {x} & 😀 \u2028 </script>';
// Every live component, a repeated field (duplicate ids/names) and hostile text.
const stack = [
  ...live.map((slug) => ({ slug })),
  { slug: "field" },
  { slug: "field", props: { label: SPECIAL, help: SPECIAL } },
  { slug: "radio-buttons" },
  { slug: "radio-buttons" },
];
const assets = { tokens: ":root{--x:1}", screen: ".stack{display:grid}" };
const repo = resolve(".");

/** Unpack entries into a fresh directory that holds only React itself. */
function unpack(entries) {
  const dir = mkdtempSync(join(tmpdir(), "dal-export-"));
  for (const { path, content } of entries) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  for (const pkg of ["react", "react-dom", "@types/react", "@types/react-dom"]) {
    mkdirSync(dirname(join(dir, "node_modules", pkg)), { recursive: true });
    symlinkSync(join(repo, "node_modules", pkg), join(dir, "node_modules", pkg));
  }
  return dir;
}

/** Bundle the component with React and render it to HTML on the server. */
async function render(dir, file, name) {
  writeFileSync(
    join(dir, "entry.jsx"),
    `import { renderToStaticMarkup } from "react-dom/server";\nimport { ${name} } from "./${file}";\nexport default renderToStaticMarkup(<${name} />);\n`,
  );
  await build({
    entryPoints: [join(dir, "entry.jsx")],
    outfile: join(dir, "out.mjs"),
    bundle: true,
    format: "esm",
    platform: "node",
    jsx: "automatic",
    // React resolves from the fixture's own node_modules, as in a consumer app.
    external: ["react", "react/*", "react-dom", "react-dom/*"],
    logLevel: "silent",
  });
  return (await import(pathToFileURL(join(dir, "out.mjs")).href)).default;
}

const ids = (html) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);

for (const target of ["html", "react", "react-ts"]) {
  test(`${target} export is complete and works in an empty directory`, async () => {
    const config = composition({ title: "Café / 42 * Launch", target, stack }, published);
    const entries = archiveEntries(config, assets);
    // The preview's advertised file list is exactly what the archive holds.
    assert.deepEqual(
      entries.map((e) => e.path),
      fileList(config.stack, target, config.title),
    );
    const [main] = entries;
    assert.doesNotMatch(main.content, /\bimport\b|require\(/);
    const dir = unpack(entries);
    try {
      let html = main.content;
      if (target === "html") {
        assert.match(html, /^<!doctype html>/);
        assert.match(html, /<meta charset="utf-8">/);
        for (const [, href] of html.matchAll(/href="(styles\/[^"]+)"/g))
          assert.equal(readFileSync(join(dir, href), "utf8").length > 0, true, href);
        assert.doesNotMatch(html, /<a>|<\/script>/);
      } else {
        if (target === "react-ts") {
          writeFileSync(
            join(dir, "tsconfig.json"),
            JSON.stringify({
              compilerOptions: {
                strict: true,
                noEmit: true,
                jsx: "react-jsx",
                module: "esnext",
                moduleResolution: "bundler",
                target: "es2022",
                lib: ["dom", "es2022"],
                skipLibCheck: true,
              },
              include: [main.path],
            }),
          );
          execFileSync(process.execPath, [join(repo, "node_modules/typescript/bin/tsc"), "-p", dir], {
            encoding: "utf8",
          });
        }
        html = await render(dir, main.path, main.path.replace(/\.\w+$/, ""));
        assert.match(html, /^<div class="stack" data-style="ujg">/);
        assert.ok(html.includes("😀"), "special characters survive as text");
        assert.doesNotMatch(html, /<a>|<\/script>/);
      }
      const all = ids(html);
      assert.equal(new Set(all).size, all.length, "ids stay unique when a component repeats");
      // Every live component left something in the output.
      assert.ok(all.length > 0 || target === "html");
      assert.match(entries[3].content, new RegExp(main.path.replace(".", "\\.")));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test("one capability rule drives every export control", () => {
  const ok = [{ slug: "button", name: "Button" }];
  assert.deepEqual(exportReadiness(ok, "react-ts"), {
    ready: true,
    reason: "Downloads 1 component as React + TypeScript.",
    blocked: [],
  });
  assert.match(exportReadiness([], "html").reason, /Add a component/);
  assert.match(exportReadiness(ok, "vue").reason, /Vue 3 \(SFC\) is not generated yet\. Choose HTML \+ CSS, React \(JSX\) or React \+ TypeScript/);
  const mixed = exportReadiness([...ok, { slug: "audio", name: "Audio" }, { slug: "audio", name: "Audio" }], "html");
  assert.equal(mixed.ready, false);
  assert.deepEqual(mixed.blocked, ["Audio"]);
  assert.match(mixed.reason, /Remove reference-only component to export: Audio\./);
  // Whatever the rule refuses, the advertised file list is empty and the server refuses too.
  for (const [items, target] of [[ok, "vue"], [[{ slug: "audio" }], "html"]]) {
    assert.deepEqual(fileList(items, target, "X"), []);
    assert.throws(() => composition({ target, stack: items }, published), ExportError);
  }
});

test("the preview shows exactly the code the archive ships", () => {
  for (const target of ["html", "react", "react-ts"]) {
    const config = composition({ title: "Preview", target, stack }, published);
    // The editor's stack carries random uids; the preview must still match the archive.
    const editor = config.stack.map((item) => ({ ...item, uid: Math.random().toString(36) }));
    const preview = generate(editor, target, config.skin, config.title);
    const [main] = archiveEntries(config, assets);
    if (target === "html") assert.ok(main.content.includes(preview));
    else assert.equal(main.content, preview);
  }
});

/** The issues composition() reports for an input, or [] when it passes. */
const issues = (input) => {
  try {
    composition(input, published);
    return [];
  } catch (error) {
    assert.ok(error instanceof ExportError, String(error));
    return error.issues;
  }
};

test("invalid input names the item and field to fix", () => {
  const cases = [
    [{ stack, target: "angular" }, /Angular is specified but not generated yet\. Choose HTML \+ CSS/],
    [{ stack, target: "cobol" }, /Unknown target "cobol"/],
    [{ stack: [] }, /Add at least one component/],
    [{ stack: [{ slug: "ghost" }] }, /Item 1 \(ghost\) is not in the catalog/],
    [{ stack: [{ slug: "constructor" }] }, /Item 1 \(constructor\) is not in the catalog/],
    [{ stack: [{ slug: "button" }, { slug: "audio" }] }, /Item 2 \(audio\) is reference-only/],
    [{ stack: [{ slug: "field", props: { type: "bogus" } }] }, /Item 1 \(field\): "Type" must be one of text, email/],
    [{ stack: [{ slug: "field", props: { required: "yes" } }] }, /"Required" must be on or off/],
    [{ stack: [{ slug: "field", props: { colour: "red" } }] }, /has no setting "colour"/],
    [{ stack: [{ slug: "field", props: { label: "x".repeat(3000) } }] }, /shorten "Label" to 2048/],
    [{ stack, skin: "unknown" }, /Unknown visual style "unknown"/],
    [{ stack, title: "   " }, /Give the composition a title/],
    [{ stack, title: "x".repeat(81) }, /80 characters/],
    [[], /JSON object/],
    [null, /JSON object/],
  ];
  for (const [input, message] of cases) {
    const found = issues(input);
    assert.ok(found.some((m) => message.test(m)), `${message} not in ${JSON.stringify(found)}`);
  }
  // Every problem is reported in one pass, not just the first.
  assert.equal(
    issues({ title: "", target: "vue", stack: [{ slug: "ghost" }, { slug: "audio" }] }).length,
    4,
  );
});

test("special-character titles still produce a valid component name", () => {
  for (const title of ["42", "!!!", "Café — 2026", "class", "<script>"]) {
    const config = composition({ title, stack: [{ slug: "button" }] }, published);
    const [main] = archiveEntries(config, assets);
    assert.match(main.path, /^Screen[A-Za-z0-9]*\.tsx$/);
    assert.match(main.content, /^export function Screen[A-Za-z0-9]*\(\)/);
  }
});
import { storeSchema } from "../lib/engineering/storage.ts";
import { example } from "../lib/engineering/sample.ts";
test("preserve existing v1 projects and reject corrupt snapshots", () => {
  const raw = { projects: [example()], id: "example", days: 30, end: "" };
  assert.deepEqual(storeSchema.parse(raw), raw);
  for (const days of [0, 1e8])
    assert.equal(storeSchema.safeParse({ ...raw, days }).success, false);
  assert.equal(storeSchema.safeParse({ ...raw, id: "missing" }).success, false);
});
import {findEntries} from "../lib/engineering/find.ts";
test("workspace search ranks titles and matches tags across ten thousand entries",()=>{
 const rows=Array.from({length:10000},(_,i)=>({name:"Component "+i,group:"Catalog",terms:"typescript",href:"/knowledge/"+i}));
 rows.push({name:"Button",group:"Actions",href:"/knowledge/button",terms:"typescript"});
 const start=performance.now();
 assert.equal(findEntries(rows,"button typescript")[0].name,"Button");
 assert.ok(performance.now()-start<1000);
});
