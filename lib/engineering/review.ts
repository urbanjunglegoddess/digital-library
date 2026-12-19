import type { SiteReport } from "./audit";
import { z } from "zod";

const measurement = z.object({
  numericValue: z.number().nonnegative().optional(),
  score: z.number().nullable().optional(),
  title: z.string().optional(),
});
const lighthouse = z.object({
  finalDisplayedUrl: z.string().optional(),
  finalUrl: z.string().optional(),
  fetchTime: z.iso.datetime({ offset: true }),
  configSettings: z.object({ formFactor: z.enum(["mobile", "desktop"]) }),
  audits: z.record(z.string(), measurement),
  categories: z.object({
    performance: z.object({ score: z.number().min(0).max(1).nullable() }),
  }),
});
export const labSchema = z.object({
  device: z.enum(["desktop", "mobile"]),
  date: z.string(),
  score: z.number().nullable(),
  lcp: z.number().optional(),
  cls: z.number().optional(),
  tbt: z.number().optional(),
  issues: z.array(z.string()),
});
export function readLab(raw: unknown, url: string) {
  const report = lighthouse.parse(raw);
  const final = new URL(report.finalDisplayedUrl ?? report.finalUrl ?? "");
  final.hash = "";
  if (final.href !== url)
    throw Error("Choose a Lighthouse file for this exact page.");
  const audits = report.audits;
  return labSchema.parse({
    device: report.configSettings.formFactor,
    date: report.fetchTime,
    score: report.categories.performance.score,
    lcp: audits["largest-contentful-paint"]?.numericValue,
    cls: audits["cumulative-layout-shift"]?.numericValue,
    tbt: audits["total-blocking-time"]?.numericValue,
    issues: Object.values(audits)
      .filter((a) => a.score === 0 && a.title)
      .map((a) => a.title!.slice(0, 160))
      .slice(0, 15),
  });
}
export function compareReviews(a: SiteReport, b: SiteReport) {
  if (a.url !== b.url) return null;
  const status = new Map(b.findings.map((f) => [f.label, f.pass]));
  const result = {
    new: [] as string[],
    resolved: [] as string[],
    remaining: [] as string[],
    unmatched: [] as string[],
  };
  for (const f of a.findings) {
    if (!status.has(f.label)) result.unmatched.push(f.label);
    else if (!f.pass)
      result[status.get(f.label) ? "new" : "remaining"].push(f.label);
    else if (!status.get(f.label)) result.resolved.push(f.label);
    status.delete(f.label);
  }
  result.unmatched.push(...status.keys());
  return result;
}
