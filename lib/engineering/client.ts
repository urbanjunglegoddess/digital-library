import type { Project } from "./metrics";
import { skills } from "./work";
export const formats = {
  Proposal: [
    "Objective",
    "Scope and exclusions",
    "Milestones and acceptance",
    "Assumptions",
    "Estimated effort, rates and currency",
  ],
  Handoff: [
    "Onboarding and prerequisites",
    "Environment variable names only",
    "Build and verification commands",
    "Release procedure",
    "Rollback and recovery",
    "Support and maintenance",
    "Open risks and owners",
  ],
  "Case study": [
    "Problem",
    "Constraints",
    "Decision and trade-offs",
    "Outcome supported by the selected evidence",
    "Lessons",
  ],
};
export type Format = keyof typeof formats;

export function competencies(project: Project) {
  const verified =
    project.id === "example" || project.synthetic
      ? []
      : (project.work ?? []).filter(
          (t) => t.status === "Verified" && t.evidence.trim(),
        );
  return skills.map((skill) => {
    const proof = new Map(
      verified
        .filter((t) => t.skill === skill)
        .map((t) => [t.evidence.trim(), t.requirement]),
    );
    return { skill, proof: [...proof] };
  });
}
export function clientText(
  project: Project,
  format: Format,
  answers: string[],
  include: string[],
  redact: string,
) {
  const clean = (v: string) => {
    let s = v.replace(
      /https?:\/\/\S+|[^\s@]+@[^\s@]+\.[^\s@]+/gi,
      "[redacted]",
    );
    for (const label of redact
      .split("\n")
      .map((v) => v.trim())
      .filter(Boolean)) {
      s = s.split(label).join("[redacted]");
    }
    return s
      .replace(
        /[<>&]/g,
        (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!,
      )
      .replace(/([\\`*_[\]#!|])/g, "\\$1")
      .replace(/\n/g, "\n> ");
  };
  const lines = ["# " + format];
  if (project.id === "example" || project.synthetic)
    lines.push("Demonstration using synthetic project data.");
  const items = project.work ?? [];
  const proof = items.filter(
    (t) =>
      t.status === "Verified" && t.evidence.trim() && include.includes(t.id),
  );
  if (format === "Proposal") {
    const site = project.sites?.[0];
    const observations =
      site?.findings.filter(
        (f, i) => include.includes("site:" + i) && !f.pass,
      ) ?? [];
    if (observations.length)
      lines.push(
        "## Observed on " + site!.at.slice(0, 10) + " · initial HTML",
        ...observations.map((f) => clean(f.label + " — " + f.evidence)),
      );
  }
  for (const [i, heading] of formats[format].entries()) {
    const value = answers[i]?.trim();
    lines.push(
      "## " + heading,
      format === "Case study" && i === 3 && !proof.length
        ? "Awaiting selected evidence."
        : value
          ? clean(value)
          : "To be confirmed.",
    );
  }
  if (proof.length)
    lines.push(
      "## Selected verification",
      ...proof.map((t) => clean(t.requirement + " — " + t.evidence)),
    );
  if (format === "Handoff") {
    const pending = items.filter((t) => t.status !== "Verified");
    lines.push(
      "## Readiness",
      items.length
        ? pending.length +
            " open check(s), including " +
            pending.filter((t) => t.status === "Blocked").length +
            " blocked."
        : "No checks recorded. Readiness is unknown.",
    );
    for (const t of pending)
      if (include.includes(t.id))
        lines.push(
          clean(
            t.status + " · " + t.requirement + " · " + (t.due || "No due date"),
          ),
        );
  }
  return lines.join("\n\n") + "\n";
}
