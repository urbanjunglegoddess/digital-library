import { readdirSync, readFileSync } from "node:fs";
import matter from "gray-matter";
import { COMPOSER_SPECS } from "../lib/composer.ts";
import { ALL_TARGETS } from "../lib/targets.ts";
import { ALL_STYLES } from "../lib/styles.ts";
const files = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => f.parentPath + "/" + f.name)
    .sort();
const docs = files("content/docs")
  .filter((s) => /\/[^_][^/]*\.mdx$/.test(s))
  .map((f) => matter(readFileSync(f)).data);
const pkg = JSON.parse(readFileSync("package.json"));
const renderers = Object.keys(COMPOSER_SPECS);
const unknown = renderers.filter((s) => !docs.some((d) => s === d.slug));
console.log(
  JSON.stringify(
    {
      pages: files("app").filter((s) => s.endsWith("/page.tsx")),
      handlers: files("app").filter((s) => s.endsWith("/route.ts")),
      scripts: files("scripts"),
      migrations: files("supabase/migrations"),
      dependencies: pkg.dependencies,
      dev: pkg.devDependencies,
      components: files("components").filter((s) => s.endsWith(".tsx")),
      documents: docs.length,
      styles: ALL_STYLES.length,
      targets: ALL_TARGETS.filter((t) => t.emit).map((t) => t.key),
      renderers,
      unknown,
      referenceOnly: docs
        .filter((d) => !renderers.includes(d.slug))
        .map((d) => d.slug),
    },
    null,
    2,
  ),
);
if (unknown.length || new Set(docs.map((d) => d.slug)).size !== docs.length)
  process.exitCode = 1;
