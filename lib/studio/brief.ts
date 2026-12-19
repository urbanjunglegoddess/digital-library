import { z } from "zod";
export const sections = ["Goals", "Approach", "Contact"] as const;
export const infoSchema = z.object({
  title: z.string().trim().min(1).max(60),
  slug: z
    .string()
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  layout: z.enum(["steps", "article"]),
  body: z.string().trim().min(1).max(2000),
});
export const configSchema = z.object({
  pages: z
    .array(infoSchema)
    .max(6)
    .refine((rows) => new Set(rows.map((p) => p.slug)).size === rows.length)
    .default([]),
  brand: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(100),
  intro: z.string().trim().min(1).max(600),
  theme: z.enum(["Forest", "Ink", "Plum"]),
  budget: z.boolean(),
  timeline: z.boolean(),
  sections: z
    .array(z.enum(sections))
    .length(3)
    .refine((v) => new Set(v).size === 3),
});
export const briefSchema = z.object({
  purpose: z.string().trim().min(8).max(3000),
  components: z.array(z.string()).max(32).default([]),
});
export function suggest(input: unknown) {
  const { purpose, components } = briefSchema.parse(input);
  const analytics = /dashboard|analytics|metrics|reporting/i.test(purpose);
  const contact = /client|intake|contact|inquir|consult|lead|form/i.test(
    purpose,
  );
  const picks = new Map<string, string>();
  if (analytics)
    for (const s of ["table", "stats-metric-card", "alert"])
      picks.set(s, "Show trends, totals and exceptions.");
  if (contact)
    for (const s of ["field", "textarea", "checkbox", "button"])
      picks.set(s, "Collect project details and explicit consent.");
  if (!contact && !analytics)
    for (const s of ["hero-banner", "card", "button"])
      picks.set(s, "Introduce the offer and give visitors a clear action.");
  for (const s of components)
    if (
      [
        "form",
        "image",
        "button",
        "table",
        "field",
        "navigation",
        "header",
        "footer",
        "link",
        "video",
      ].includes(s) &&
      !picks.has(s)
    )
      picks.set(s, "Detected in the selected website review.");
  return {
    starter: contact ? "intake" : analytics ? "dashboard" : "landing-hero",
    picks: [...picks].map(([slug, reason]) => ({ slug, reason })),
    budget: /budget|price|cost|estimate/i.test(purpose),
    timeline: /tim(e|ing)|date|deadline|launch/i.test(purpose),
  };
}
