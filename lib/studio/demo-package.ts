import { readFile } from "node:fs/promises";
import { clientText, type Format } from "@/lib/engineering/client";
import { createZip } from "@/lib/zip";
import { northstarProject } from "./northstar";
import { projectZip } from "./package";

// Deliberately takes no client input. Only these files enter the sample archive.
export async function demoZip() {
  const project = northstarProject();
  const ids = project.work.map((item) => item.id);
  const report = (format: Format) =>
    clientText(
      project,
      format,
      project.notes["client " + format],
      format === "Proposal" ? [] : ids,
      "",
    );
  const assets = await Promise.all(
    ["START-HERE.md", "sample-work.png", "sample-case.png"].map(
      async (path) => ({
        path,
        content: await readFile("demos/northstar/" + path),
      }),
    ),
  );
  // ZIP stores local wall time. Pin it at both levels for reproducible builds.
  const date = new Date(2000, 0, 1);
  return createZip(
    [
      ...assets,
      {
        path: "northstar-project.json",
        content: JSON.stringify(project, null, 2),
      },
      {
        path: "client-intake.zip",
        content: await projectZip(project.studio.config, date),
      },
      { path: "proposal.md", content: report("Proposal") },
      { path: "handoff.md", content: report("Handoff") },
      { path: "case-study.md", content: report("Case study") },
    ].map((entry) => ({ ...entry, date })),
  );
}
