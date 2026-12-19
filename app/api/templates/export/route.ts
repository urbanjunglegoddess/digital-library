import { readFile } from "node:fs/promises";
import { createZip } from "@/lib/zip";
import { composition } from "@/lib/export";
import { getAllSlugs } from "@/lib/content";
import { fileList, generate } from "@/components/build/generate";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const input = await request.text();
  if (input.length > 512000)
    return Response.json(
      { message: "Reduce your selection to 512 KB or less." },
      { status: 413 },
    );
  let config;
  try {
    config = composition(JSON.parse(input), new Set(getAllSlugs()));
  } catch {
    return Response.json(
      {
        message:
          "Use a supported target and 1–200 live components with valid settings.",
      },
      { status: 422 },
    );
  }
  const { stack, target, title, skin } = config;
  const paths = fileList(stack, target, title);
  const source = generate(stack, target, skin, title);
  const contents = [
    target === "html"
      ? '<link rel="stylesheet" href="styles/tokens.css"><link rel="stylesheet" href="styles/screen.css">' +
        source
      : source,
    await readFile("styles/tokens.css", "utf8"),
    (await readFile("components/button/button.css", "utf8")).replace(
      "../../styles/tokens.css",
      "./tokens.css",
    ) +
      "\n.stack{display:grid;gap:1rem;font-family:system-ui}.stack small,.stack cite,.field label{display:block}.field input,.field textarea{font:inherit;padding:.65em;max-width:100%}",
    "Open the HTML directly, or import the named React component and both stylesheets into a React 19 application. This archive contains component code only.",
  ];
  return new Response(
    new Uint8Array(
      createZip(paths.map((path, i) => ({ path, content: contents[i] }))),
    ),
    {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition":
          'attachment; filename="components-' + skin + '.zip"',
        "Cache-Control": "private, no-store",
      },
    },
  );
}
