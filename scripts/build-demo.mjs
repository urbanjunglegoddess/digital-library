import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { demoZip } from "../lib/studio/demo-package.ts";

const archive = resolve("dist/northstar-demo.zip");
const bytes = await demoZip();
await mkdir("dist", { recursive: true });
await writeFile(archive, bytes);
console.log("Built", archive);
console.log(
  "Extract the archive and open START-HERE.md to try Northstar Studio.",
);
