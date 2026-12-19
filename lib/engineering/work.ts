import { z } from "zod";
export const skills = [
  "Accessibility",
  "Frontend",
  "Backend",
  "Testing",
  "Operations",
  "Architecture",
  "Data",
] as const;
export const states = ["Open", "Blocked", "In progress", "Verified"] as const;
export const itemSchema = z
  .object({
    id: z.string().min(1),
    requirement: z.string().min(1).max(140),
    acceptance: z.string().min(1).max(1000),
    decision: z.string().max(500),
    evidence: z.string().max(500),
    skill: z.enum(skills),
    status: z.enum(states),
    due: z.union([z.literal(""), z.iso.date()]),
    release: z.string().max(80),
  })
  .refine(
    (t) => t.status !== "Verified" || !!t.evidence.trim(),
    "Verification requires evidence.",
  );
export type Item = z.infer<typeof itemSchema>;
export function releaseChecks(release: string): Item[] {
  return [
    [
      "Regression tests",
      "Record a clean build and the test run for this version.",
      "Testing",
    ],
    [
      "Keyboard and mobile review",
      "Exercise the primary flow and its error states at 320px and desktop.",
      "Accessibility",
    ],
    [
      "Release and rollback",
      "Confirm the target version, backup and tested restore command.",
      "Operations",
    ],
    [
      "Maintenance",
      "Assign support, retention and the next review date.",
      "Operations",
    ],
  ].map(([requirement, acceptance, skill]) =>
    itemSchema.parse({
      release,
      requirement,
      acceptance,
      skill,
      id: crypto.randomUUID(),
      decision: "",
      evidence: "",
      due: "",
      status: "Open",
    }),
  );
}
