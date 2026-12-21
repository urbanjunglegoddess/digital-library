import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { composition } from "../lib/export.ts";
import { generate } from "../components/build/generate.ts";
import { COMPOSER_SPECS } from "../lib/composer.ts";
const slugs = new Set(Object.keys(COMPOSER_SPECS));
const stack = [...slugs, "field"].map((slug) => ({ slug }));
stack.push({ slug: "field", props: { label: '<a> " {x} & 😀' } });
test("generated component source is standalone and syntactically valid", () => {
  const item = composition({ stack }, slugs);
  for (const target of ["react", "react-ts"]) {
    const code = generate(item.stack, target, "ujg", "42 / * / ");
    assert.doesNotMatch(code, /import |renderer pending/);
    assert.deepEqual(
      ts.transpileModule(code, {
        fileName: "demo.tsx",
        reportDiagnostics: true,
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX },
      }).diagnostics,
      [],
    );
  }
  const html = generate(item.stack, "html", "ujg", "Example");
  assert.doesNotMatch(html, /<a>/);
  assert.match(html, /&#60;a&#62;/);
});
test("reject unsupported targets, options and missing components", () => {
  for (const input of [
    { stack, target: "angular" },
    { stack: [] },
    { stack: [{ slug: "field", props: { type: "bogus" } }] },
    { stack: [{ slug: "constructor" }] },
    { stack, skin: "unknown" },
  ])
    assert.throws(() => composition(input, slugs));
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
