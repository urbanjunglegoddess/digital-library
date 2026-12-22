import { readFile } from "node:fs/promises";
import { createZip } from "@/lib/zip";
import { archiveEntries, composition, ExportError } from "@/lib/export";
import { getAllSlugs } from "@/lib/content";
export const runtime = "nodejs";

/** Layout rules the generated markup relies on, appended to the button styles. */
const LAYOUT =
  "\n.stack{display:grid;gap:1rem;font-family:system-ui}.stack small,.stack cite,.field label{display:block}.field input,.field textarea{font:inherit;padding:.65em;max-width:100%}";

export async function POST(request: Request) {
  const input = await request.text();
  if (input.length > 512000)
    return Response.json(
      { message: "Reduce your selection to 512 KB or less.", issues: [] },
      { status: 413 },
    );
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    return Response.json(
      { message: "Send the export settings as JSON.", issues: [] },
      { status: 400 },
    );
  }
  let config;
  try {
    config = composition(parsed, new Set(getAllSlugs()));
  } catch (error) {
    if (!(error instanceof ExportError)) throw error;
    // Every problem at once, so the person can fix them in one pass.
    const more = error.issues.length - 1;
    return Response.json(
      {
        message: error.message + (more > 0 ? ` (and ${more} more)` : ""),
        issues: error.issues,
      },
      { status: 422 },
    );
  }
  // All files are produced before the response starts: a failure here is a 500
  // with no body, never a truncated archive.
  const entries = archiveEntries(config, {
    tokens: await readFile("styles/tokens.css", "utf8"),
    screen:
      (await readFile("components/button/button.css", "utf8")).replace(
        "../../styles/tokens.css",
        "./tokens.css",
      ) + LAYOUT,
  });
  return new Response(new Uint8Array(createZip(entries)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition":
        'attachment; filename="components-' + config.skin + '.zip"',
      "Cache-Control": "private, no-store",
    },
  });
}
