import { readFile } from "node:fs/promises";
import { createZip } from "@/lib/zip";
import { configSchema } from "./brief";

const files = [
  ".env.example",
  ".gitignore",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "setup.sh",
  "README.md",
  "app/page.tsx",
  "app/Information.tsx",
  "app/info/[slug]/page.tsx",
  "app/layout.tsx",
  "app/style.css",
  "app/form.css",
  "app/Intake.tsx",
  "app/api/intake/store.ts",
  "app/api/intake/route.ts",
  "tests/form.test.mjs",
];
export async function projectZip(input: unknown, date?: Date) {
  const config = configSchema.parse(input);
  const entries = await Promise.all(
    files.map(async (path) => ({
      path,
      date,
      content: await readFile("starters/intake/" + path),
    })),
  );
  return createZip([
    ...entries,
    { path: "app/brief.json", date, content: JSON.stringify(config, null, 2) },
  ]);
}
