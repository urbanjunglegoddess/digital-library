/**
 * Coverage audit (roadmap #24).
 *
 * `collectInventory()` reads the checkout; `auditInventory()` is pure and turns
 * those facts into findings, each tied to the issue that repairs it. Keeping the
 * two apart is what lets tests feed in a fixture (an unregistered renderer, a
 * broken nav link) without touching the real catalog.
 *
 * Severity:
 *   error — the build ships something broken; `npm run inventory` exits 1.
 *   warn  — a claim or gap a visitor can see; reported, does not fail CI.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import matter from "gray-matter";

export type Severity = "error" | "warn";

export interface Finding {
  id: string;
  severity: Severity;
  message: string;
  /** `path:line` references, relative to the repo root. */
  refs: string[];
  /** The roadmap issue that owns the repair. */
  issue: number;
}

export interface DocFacts {
  slug: string;
  status: string;
  category: string;
  file: string;
}

export interface TermFacts {
  slug: string;
  related: string[];
  file: string;
}

export interface PageFacts {
  file: string;
  route: string;
  canonical: boolean;
  noindex: boolean;
}

export interface NavLink {
  href: string;
  ref: string;
}

export interface Claim {
  name: string;
  value: number;
  ref: string;
}

export interface InventoryFacts {
  docs: DocFacts[];
  terms: TermFacts[];
  renderers: string[];
  targets: { key: string; emit: boolean }[];
  styles: number;
  pages: PageFacts[];
  handlers: string[];
  migrations: string[];
  scripts: string[];
  components: string[];
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  navLinks: NavLink[];
  claims: Claim[];
}

/* ------------------------------------------------------------------------ */
/* Collection                                                               */
/* ------------------------------------------------------------------------ */

const walk = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => join(f.parentPath, f.name))
        .sort()
    : [];

/** `app/(auth)/login/page.tsx` → `/login`; `app/page.tsx` → `/`. */
export function routeOf(pageFile: string): string {
  const parts = pageFile
    .replace(/\\/g, "/")
    .replace(/^app\//, "")
    .split("/")
    .slice(0, -1)
    .filter((p) => !/^\(.*\)$/.test(p));
  return "/" + parts.join("/");
}

const lineOf = (text: string, index: number) =>
  text.slice(0, index).split("\n").length;

/** Every `href="/x"` and `href: "/x"` in a source file. */
export function extractHrefs(text: string, file: string): NavLink[] {
  const out: NavLink[] = [];
  for (const m of text.matchAll(/href(?:=|:\s*)"(\/[^"#?]*)[^"]*"/g))
    out.push({ href: m[1], ref: `${file}:${lineOf(text, m.index)}` });
  return out;
}

/** Numeric constants that a page renders as a capability claim. */
export function extractClaims(text: string, file: string): Claim[] {
  const out: Claim[] = [];
  for (const m of text.matchAll(/const ([A-Z_]+(?:COUNT|TOTAL)) = (\d+);/g))
    out.push({ name: m[1], value: Number(m[2]), ref: `${file}:${lineOf(text, m.index)}` });
  const audited = text.search(/audited for accessibility/);
  if (audited >= 0) out.push({ name: "AUDITED_COPY", value: 1, ref: `${file}:${lineOf(text, audited)}` });
  return out;
}

export interface CollectOptions {
  root: string;
  renderers: string[];
  targets: { key: string; emit: boolean }[];
  styles: number;
  /** Override the docs folder (tests point this at a fixture). */
  docsDir?: string;
}

export function collectInventory(opts: CollectOptions): InventoryFacts {
  const { root } = opts;
  const rel = (p: string) => relative(root, p).replace(/\\/g, "/");
  const read = (p: string) => readFileSync(join(root, p), "utf8");
  const docsDir = opts.docsDir ?? join(root, "content/docs");

  const mdx = (dir: string) =>
    walk(dir).filter((f) => /\.mdx$/.test(f) && !/\/_[^/]*$/.test(f.replace(/\\/g, "/")));

  const docs = mdx(docsDir).map((f) => {
    const d = matter(readFileSync(f)).data;
    return {
      slug: String(d.slug ?? ""),
      status: String(d.status ?? ""),
      category: String(d.category ?? ""),
      file: rel(f),
    };
  });

  const terms = mdx(join(root, "content/terms")).map((f) => {
    const d = matter(readFileSync(f)).data;
    return {
      slug: String(d.slug ?? ""),
      related: Array.isArray(d.related) ? d.related.map(String) : [],
      file: rel(f),
    };
  });

  const appFiles = walk(join(root, "app")).map(rel);
  const pages = appFiles
    .filter((f) => f.endsWith("/page.tsx"))
    .map((file) => {
      const text = read(file);
      return {
        file,
        route: routeOf(file),
        canonical: /canonical/.test(text),
        noindex: /robots:\s*\{[^}]*index:\s*false/.test(text),
      };
    });

  const navFiles = ["components/site/AppShell.tsx", "components/engineering/Workbench.tsx"];
  const navLinks = navFiles
    .filter((f) => existsSync(join(root, f)))
    .flatMap((f) => extractHrefs(read(f), f));

  const claimFile = "app/library/page.tsx";
  const claims = existsSync(join(root, claimFile)) ? extractClaims(read(claimFile), claimFile) : [];

  const pkg = JSON.parse(read("package.json"));

  return {
    docs,
    terms,
    renderers: opts.renderers,
    targets: opts.targets,
    styles: opts.styles,
    pages,
    handlers: appFiles.filter((f) => f.endsWith("/route.ts")),
    migrations: walk(join(root, "supabase/migrations")).map(rel),
    scripts: walk(join(root, "scripts")).map(rel),
    components: walk(join(root, "components")).map(rel).filter((f) => f.endsWith(".tsx")),
    dependencies: pkg.dependencies ?? {},
    devDependencies: pkg.devDependencies ?? {},
    navLinks,
    claims,
  };
}

/* ------------------------------------------------------------------------ */
/* Audit                                                                    */
/* ------------------------------------------------------------------------ */

/** Does `href` resolve to a page route, counting `[param]` segments as wildcards? */
export function resolves(href: string, routes: string[]): boolean {
  const want = href.replace(/\/$/, "") || "/";
  return routes.some((route) => {
    if (route === want) return true;
    const a = route.split("/");
    const b = want.split("/");
    return a.length === b.length && a.every((seg, i) => /^\[.+\]$/.test(seg) || seg === b[i]);
  });
}

const PER_USER = ["/dashboard", "/account", "/settings", "/login", "/signup", "/recover", "/workspace"];

export interface Report {
  counts: Record<string, number>;
  statuses: Record<string, number>;
  categories: string[];
  emitting: string[];
  referenceOnly: string[];
  findings: Finding[];
}

export function auditInventory(f: InventoryFacts): Report {
  const findings: Finding[] = [];
  const add = (x: Finding) => findings.push(x);
  const docSlugs = new Set(f.docs.map((d) => d.slug));
  const docBySlug = new Map(f.docs.map((d) => [d.slug, d]));

  // 1. Renderers registered for a component that has no document.
  for (const slug of f.renderers.filter((s) => !docSlugs.has(s)))
    add({
      id: `renderer-without-doc:${slug}`,
      severity: "error",
      message: `Renderer "${slug}" is registered in lib/composer.ts but no document in content/docs has that slug.`,
      refs: ["lib/composer.ts"],
      issue: 42,
    });

  // 2. Duplicate document slugs.
  const seen = new Map<string, string[]>();
  for (const d of f.docs) seen.set(d.slug, [...(seen.get(d.slug) ?? []), d.file]);
  for (const [slug, files] of seen)
    if (files.length > 1)
      add({
        id: `duplicate-slug:${slug}`,
        severity: "error",
        message: `Slug "${slug}" is used by ${files.length} documents.`,
        refs: files,
        issue: 24,
      });

  // 3. Navigation that points at no route.
  const routes = f.pages.map((p) => p.route);
  for (const link of f.navLinks)
    if (!resolves(link.href, routes))
      add({
        id: `nav-dead-link:${link.href}`,
        severity: "error",
        message: `Navigation links to ${link.href}, which no page serves.`,
        refs: [link.ref],
        issue: 30,
      });

  // 4. Dictionary cross-references that resolve to nothing.
  const termSlugs = new Set(f.terms.map((t) => t.slug));
  for (const t of f.terms)
    for (const r of t.related.filter((r) => !termSlugs.has(r)))
      add({
        id: `term-related-missing:${t.slug}->${r}`,
        severity: "error",
        message: `Term "${t.slug}" lists related term "${r}", which does not exist.`,
        refs: [t.file],
        issue: 24,
      });

  // 5. Pages that neither declare a canonical nor opt out of indexing.
  for (const p of f.pages) {
    const perUser = PER_USER.includes(p.route);
    if (!p.canonical && !p.noindex)
      add({
        id: `page-metadata:${p.route}`,
        severity: "warn",
        message: perUser
          ? `${p.route} is per-user but neither sets robots noindex nor declares a canonical.`
          : `${p.route} has no canonical; it inherits none from the root layout.`,
        refs: [p.file],
        issue: 29,
      });
  }

  // 6. Capability claims that the catalog does not back.
  const emitting = f.targets.filter((t) => t.emit).map((t) => t.key);
  const categories = [...new Set(f.docs.map((d) => d.category).filter(Boolean))].sort();
  for (const c of f.claims) {
    const actual =
      c.name === "TARGET_COUNT" ? emitting.length : c.name === "CATEGORY_TOTAL" ? categories.length : null;
    if (actual !== null && actual !== c.value)
      add({
        id: `claim:${c.name}`,
        severity: "warn",
        message:
          c.name === "TARGET_COUNT"
            ? `Advertises ${c.value} language targets; ${actual} produce code (${emitting.join(", ")}). The rest are listed but disabled.`
            : `Shows categories out of ${c.value}; the catalog has ${actual}.`,
        refs: [c.ref],
        issue: 26,
      });
  }

  // 7. "Audited" copy while no component has reached the audited rung.
  const statuses: Record<string, number> = {};
  for (const d of f.docs) statuses[d.status] = (statuses[d.status] ?? 0) + 1;
  const auditedCopy = f.claims.find((c) => c.name === "AUDITED_COPY");
  if (auditedCopy && !statuses.audited)
    add({
      id: "claim:audited",
      severity: "warn",
      message: `Copy says every component is "audited for accessibility"; ${statuses.audited ?? 0} of ${f.docs.length} documents have status audited.`,
      refs: [auditedCopy.ref],
      issue: 26,
    });

  // 8. Documents with no live renderer (reference-only) — tracked, not a failure.
  const referenceOnly = f.docs.filter((d) => !f.renderers.includes(d.slug)).map((d) => d.slug).sort();
  if (referenceOnly.length)
    add({
      id: "reference-only",
      severity: "warn",
      message: `${referenceOnly.length} of ${f.docs.length} documents have no live renderer and fall back to the generic preview.`,
      refs: referenceOnly.slice(0, 5).map((s) => docBySlug.get(s)!.file),
      issue: 42,
    });

  findings.sort((a, b) => (a.severity === b.severity ? a.id.localeCompare(b.id) : a.severity === "error" ? -1 : 1));

  return {
    counts: {
      documents: f.docs.length,
      terms: f.terms.length,
      renderers: f.renderers.length,
      referenceOnly: referenceOnly.length,
      categories: categories.length,
      styles: f.styles,
      targetsListed: f.targets.length,
      targetsEmitting: emitting.length,
      pages: f.pages.length,
      handlers: f.handlers.length,
      migrations: f.migrations.length,
      scripts: f.scripts.length,
      components: f.components.length,
      dependencies: Object.keys(f.dependencies).length,
      devDependencies: Object.keys(f.devDependencies).length,
    },
    statuses,
    categories,
    emitting,
    referenceOnly,
    findings,
  };
}

/* ------------------------------------------------------------------------ */
/* Rendering                                                                */
/* ------------------------------------------------------------------------ */

const REPO = "https://github.com/urbanjunglegoddess/digital-library";

export function renderMarkdown(f: InventoryFacts, r: Report): string {
  const row = (k: string, v: string | number) => `| ${k} | ${v} |`;
  const errors = r.findings.filter((x) => x.severity === "error").length;
  const lines = [
    "# Coverage inventory",
    "",
    "<!-- Generated by `npm run inventory -- --write`. Do not edit by hand. -->",
    "",
    `Roadmap [#24](${REPO}/issues/24). Regenerate after changing routes, docs, renderers or targets.`,
    `CI runs \`npm run inventory\` and fails on any **error** finding (${errors} now).`,
    "",
    "## Counts",
    "",
    "| Item | Count |",
    "| ---- | ----- |",
    ...Object.entries(r.counts).map(([k, v]) => row(k, v)),
    "",
    "## Component status",
    "",
    "| Status | Documents |",
    "| ------ | --------- |",
    ...Object.entries(r.statuses).sort().map(([k, v]) => row(k, v)),
    "",
    `Categories (${r.categories.length}): ${r.categories.join(", ")}.`,
    "",
    `Targets that produce code: ${r.emitting.join(", ")} (${r.emitting.length} of ${f.targets.length}).`,
    "",
    "## Findings",
    "",
    "| Severity | Finding | Where | Repair |",
    "| -------- | ------- | ----- | ------ |",
    ...r.findings.map(
      (x) =>
        `| ${x.severity} | ${x.message.replace(/\|/g, "\\|")} | ${x.refs.map((p) => `\`${p}\``).join("<br>")} | [#${x.issue}](${REPO}/issues/${x.issue}) |`,
    ),
    "",
    "## Routes",
    "",
    "| Route | File | Canonical | Noindex |",
    "| ----- | ---- | --------- | ------- |",
    ...f.pages.map((p) => `| \`${p.route}\` | \`${p.file}\` | ${p.canonical ? "yes" : "—"} | ${p.noindex ? "yes" : "—"} |`),
    "",
    "## Route handlers",
    "",
    ...f.handlers.map((h) => `- \`${h}\``),
    "",
    "## Migrations",
    "",
    ...f.migrations.map((m) => `- \`${m}\``),
    "",
    "## Scripts",
    "",
    ...f.scripts.map((s) => `- \`${s}\``),
    "",
    "## Reference-only documents",
    "",
    r.referenceOnly.length ? r.referenceOnly.map((s) => `\`${s}\``).join(", ") : "None.",
    "",
  ];
  return lines.join("\n");
}
