/**
 * Component export (roadmap #25).
 *
 * `composition()` validates a Build Hub / Template Hub selection and throws an
 * `ExportError` listing every problem it found, each naming the item and field
 * so the person can fix it. Nothing is assembled until the whole input passes,
 * so a bad request never yields a partial archive.
 *
 * `archiveEntries()` is pure: given a valid composition and the two stylesheets
 * it returns every file the ZIP will hold. The generated component uses only
 * native elements, so the archive has no imports to satisfy beyond React itself.
 */
import { z } from "zod";
import { hasRenderer, specFor } from "./composer";
import { ALL_STYLES } from "./styles";
import { ALL_TARGETS, TARGETS_BY_KEY } from "./targets";
import type { StackItem } from "@/components/build/types";
import { escapeText, generate, identifier } from "@/components/build/generate";

export const MAX_ITEMS = 200;
export const MAX_TEXT = 2048;

export class ExportError extends Error {
  constructor(readonly issues: string[]) {
    super(issues[0] ?? "Check the export settings.");
    this.name = "ExportError";
  }
}

const generating = ALL_TARGETS.filter((t) => t.emit);
const labels = generating.map((t) => t.label);
const generatingNames =
  labels.length > 1 ? labels.slice(0, -1).join(", ") + " or " + labels.at(-1) : labels.join("");

const envelope = z.object({
  title: z.unknown().optional(),
  target: z.unknown().optional(),
  skin: z.unknown().optional(),
  stack: z.unknown().optional(),
});

export interface Composition {
  title: string;
  skin: string;
  target: string;
  stack: StackItem[];
}

const describe = (i: number, slug: string) => `Item ${i + 1} (${slug || "no component"})`;

export function composition(input: unknown, published: Set<string>): Composition {
  const issues: string[] = [];
  const env = envelope.safeParse(input);
  if (!env.success || input === null || Array.isArray(input))
    throw new ExportError(["Send the export settings as a JSON object."]);
  const raw = env.data;

  // Title → becomes the component name and file name, so it needs a letter or digit.
  let title = "Composition";
  if (raw.title !== undefined) {
    if (typeof raw.title !== "string") issues.push("Title must be text.");
    else if (!raw.title.trim()) issues.push("Give the composition a title.");
    else if (raw.title.trim().length > 80) issues.push("Shorten the title to 80 characters or fewer.");
    else title = raw.title.trim();
  }

  let target = "react-ts";
  if (raw.target !== undefined) {
    const key = String(raw.target);
    const known = TARGETS_BY_KEY[key];
    if (!known) issues.push(`Unknown target "${key}". Choose ${generatingNames}.`);
    else if (!known.emit)
      issues.push(`${known.label} is specified but not generated yet. Choose ${generatingNames}.`);
    else target = key;
  }

  let skin = "ujg";
  if (raw.skin !== undefined) {
    if ((ALL_STYLES as readonly string[]).includes(String(raw.skin))) skin = String(raw.skin);
    else issues.push(`Unknown visual style "${String(raw.skin)}".`);
  }

  const stack: StackItem[] = [];
  if (!Array.isArray(raw.stack) || raw.stack.length === 0)
    issues.push("Add at least one component before exporting.");
  else if (raw.stack.length > MAX_ITEMS)
    issues.push(`Export at most ${MAX_ITEMS} components at a time; this has ${raw.stack.length}.`);
  else
    raw.stack.forEach((entry: unknown, i: number) => {
      const row = (entry ?? {}) as { slug?: unknown; props?: unknown };
      const slug = typeof row.slug === "string" ? row.slug : "";
      const who = describe(i, slug);
      if (!slug || !published.has(slug)) {
        issues.push(`${who} is not in the catalog. Remove it.`);
        return;
      }
      if (!hasRenderer(slug)) {
        issues.push(`${who} is reference-only and has no code generator yet. Remove it or pick a live component.`);
        return;
      }
      const { fields, defaults } = specFor(slug);
      const props: Record<string, string | boolean> = { ...defaults };
      if (row.props !== undefined && (typeof row.props !== "object" || row.props === null || Array.isArray(row.props))) {
        issues.push(`${who}: settings must be an object.`);
        return;
      }
      for (const [key, value] of Object.entries((row.props ?? {}) as Record<string, unknown>)) {
        const field = fields.find((f) => f.key === key);
        if (!field) {
          issues.push(`${who} has no setting "${key}".`);
          continue;
        }
        const expected = typeof defaults[key];
        if (typeof value !== expected) {
          issues.push(`${who}: "${field.label}" must be ${expected === "boolean" ? "on or off" : "text"}.`);
          continue;
        }
        if (typeof value === "string" && value.length > MAX_TEXT) {
          issues.push(`${who}: shorten "${field.label}" to ${MAX_TEXT} characters or fewer.`);
          continue;
        }
        if (field.options && !field.options.includes(String(value))) {
          issues.push(`${who}: "${field.label}" must be one of ${field.options.join(", ")}.`);
          continue;
        }
        props[key] = value as string | boolean;
      }
      // Indexed uids keep ids and radio-group names unique when a component repeats.
      stack.push({ slug, uid: "item" + i, name: slug, category: "", props });
    });

  if (issues.length) throw new ExportError(issues);
  return { title, skin, target, stack };
}

export interface ArchiveAssets {
  tokens: string;
  screen: string;
}

const readme = (c: Composition, main: string) => {
  const t = TARGETS_BY_KEY[c.target];
  const use =
    c.target === "html"
      ? `Open \`${main}\` in a browser. It links both stylesheets with relative paths.`
      : [
          "Copy the files into a React 19 project, then:",
          "",
          "```" + (c.target === "react-ts" ? "tsx" : "jsx"),
          'import "./styles/tokens.css";',
          'import "./styles/screen.css";',
          `import { ${identifier(c.title)} } from "./${identifier(c.title)}";`,
          "```",
          "",
          "The component uses only native elements, so React is its only dependency.",
        ].join("\n");
  return [
    `# ${c.title}`,
    "",
    `${c.stack.length} component${c.stack.length === 1 ? "" : "s"}, ${t.label}, visual style \`${c.skin}\`.`,
    "",
    "## Files",
    "",
    `- \`${main}\` — the composition`,
    "- `styles/tokens.css` — design tokens for every visual style",
    "- `styles/screen.css` — component and layout styles",
    "",
    "## Use",
    "",
    use,
    "",
  ].join("\n");
};

/** Every file in the export, in archive order. Pure; throws only on a programming error. */
export function archiveEntries(c: Composition, assets: ArchiveAssets) {
  const main = identifier(c.title) + "." + TARGETS_BY_KEY[c.target].ext;
  const source = generate(c.stack, c.target, c.skin, c.title);
  const content =
    c.target === "html"
      ? [
          "<!doctype html>",
          '<html lang="en">',
          "<head>",
          '<meta charset="utf-8">',
          '<meta name="viewport" content="width=device-width, initial-scale=1">',
          `<title>${escapeText(c.title)}</title>`,
          '<link rel="stylesheet" href="styles/tokens.css">',
          '<link rel="stylesheet" href="styles/screen.css">',
          "</head>",
          "<body>",
          source,
          "</body>",
          "</html>",
          "",
        ].join("\n")
      : source;
  return [
    { path: main, content },
    { path: "styles/tokens.css", content: assets.tokens },
    { path: "styles/screen.css", content: assets.screen },
    { path: "README.md", content: readme(c, main) },
  ];
}
