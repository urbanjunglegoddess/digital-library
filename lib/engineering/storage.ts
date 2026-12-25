import { itemSchema } from "./work";
import { configSchema } from "../studio/brief";
import { labSchema } from "./review";
import { z } from "zod";

export const eventSchema = z.object({
  id: z.string().min(1),
  service: z.string().min(1),
  change: z.string().min(1),
  time: z.iso.datetime(),
  lead: z.number().nonnegative(),
  recovery: z.number().nonnegative().nullable(),
});
export const siteSchema = z.object({
  lab: z.array(labSchema).max(2).optional(),
  url: z.url({ protocol: /^https?$/ }),
  at: z.iso.datetime(),
  title: z.string(),
  bytes: z.number(),
  scripts: z.number(),
  images: z.number(),
  links: z.number(),
  components: z.array(z.string().regex(/^[a-z0-9-]+$/)),
  findings: z.array(
    z.object({
      area: z.string(),
      label: z.string(),
      pass: z.boolean(),
      evidence: z.string(),
      fix: z.string(),
    }),
  ),
});
export const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(50),
  studio: z
    .object({
      purpose: z.string().max(3000),
      config: configSchema.extend({
        brand: z.string().max(64),
        title: z.string().max(100),
        intro: z.string().max(600),
      }),
    })
    .optional(),
  work: z.array(itemSchema).optional(),
  revision: z.number().int().nonnegative().optional(),
  synthetic: z.boolean().optional(),
  notes: z.record(z.string(), z.array(z.string())),
  events: z.array(eventSchema),
  sites: z.array(siteSchema).max(5).optional(),
});
export const storeSchema = z
  .object({
    id: z.string(),
    days: z.union([z.literal(7), z.literal(14), z.literal(30), z.literal(90)]),
    end: z.union([z.literal(""), z.iso.date()]),
    projects: z.array(projectSchema),
  })
  .refine(
    (s) =>
      s.projects.some((p) => p.id === s.id) &&
      new Set(s.projects.map((p) => p.id)).size === s.projects.length,
  );
