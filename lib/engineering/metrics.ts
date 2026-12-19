import type { SiteReport } from "./audit";
export interface Deployment {
  id: string;
  time: string;
  service: string;
  change: string;
  lead: number;
  // null means successful. Zero is a failed change with immediate recovery.
  recovery: number | null;
}

export interface Project {
  id: string;
  name: string;
  events: Deployment[];
  notes: Record<string, string[]>;
  sites?: SiteReport[];
  work?: import("./work").Item[];
  revision?: number;
  synthetic?: boolean;
  studio?: {
    purpose: string;
    config: typeof import("@/starters/intake/app/brief.json");
  };
}

export const day = 86400000;
export const dateKey = (time: number) =>
  new Date(time).toISOString().slice(0, 10);
export function stamp(value: number | string, time = false) {
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...(time ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  });
}

export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const m = Math.floor(sorted.length / 2);
  return (sorted[m] + sorted[sorted.length - 1 - m]) / 2;
}

export function summarize(events: Deployment[], days: number) {
  const failures = events.flatMap((e) =>
    e.recovery === null ? [] : [e.recovery],
  );
  return [
    events.length / days,
    median(events.map((e) => e.lead)),
    events.length ? (100 * failures.length) / events.length : null,
    median(failures),
  ];
}
export const metrics = [
  [
    "Deployment frequency",
    "Production deployments divided by calendar days in the window, including days with no releases.",
  ],
  [
    "Lead time for changes",
    "Median minutes from commit to production across all releases.",
  ],
  [
    "Change failure rate",
    "Percentage of deployments requiring intervention. Enter a recovery time for each failure.",
  ],
  [
    "Recovery time",
    "Median time to restore service after a failed deployment. Successful deployments are excluded.",
  ],
] as const;

export function display(value: number | null, index: number) {
  if (value === null) return "—";
  if (index === 0) return value.toFixed(1) + " /day";
  if (index === 2) return value.toFixed(1) + "%";
  if (value < 1) return Math.round(value * 60) + " sec";
  if (value >= 1440) return (value / 1440).toFixed(1) + " days";
  if (value < 60) return Math.round(value) + " min";
  const min = Math.round(value) % 60;
  return (
    Math.floor(Math.round(value) / 60) + "h" + (min ? " " + min + "m" : "")
  );
}

export function analyze(events: Deployment[], days: number, endDate?: string) {
  const sorted = [...events].sort((a, b) => b.time.localeCompare(a.time));
  const end = Date.parse(
    endDate || sorted[0]?.time.slice(0, 10) || dateKey(Date.now()),
  );
  const start = end - (days - 1) * day;
  const buckets = Array.from({ length: days * 2 }, (): Deployment[] => []);
  for (const e of sorted) {
    const i = Math.floor((Date.parse(e.time) - start) / day) + days;
    if (i >= 0 && i < buckets.length) buckets[i].push(e);
  }
  const current = sorted.filter(
    (e) => Date.parse(e.time) >= start && Date.parse(e.time) < end + day,
  );
  const previous = buckets.slice(0, days).flat();
  const services = new Map<string, Deployment[]>();
  current.forEach((e) => {
    if (!services.has(e.service)) services.set(e.service, []);
    services.get(e.service)!.push(e);
  });
  return {
    start,
    end,
    days,
    current,
    previous,
    services: [...services],
    buckets,
    values: summarize(current, days),
    baseline: summarize(previous, days),
  };
}
export type Analysis = ReturnType<typeof analyze>;

// Resample whole weeks so weekday effects and within-week correlations survive.
// Deterministic seed keeps an exported review reproducible.
export function forecast(counts: number[], weeks: number) {
  if (
    !Number.isInteger(weeks) ||
    weeks < 1 ||
    weeks > 8 ||
    counts.some((n) => !Number.isSafeInteger(n) || n < 0)
  )
    return null;
  const history: number[] = [];
  for (let i = counts.length; i >= 7; i -= 7)
    history.unshift(counts.slice(i - 7, i).reduce((a, b) => a + b, 0));
  if (history.length < 4) return null;
  function simulate(history: number[]) {
    let seed = 41;
    const trials = Array.from({ length: 2000 }, () => {
      let total = 0;
      for (let i = 0; i < weeks; i++) {
        seed = (seed * 16807) % 2147483647;
        total += history[Math.floor((seed / 2147483647) * history.length)];
      }
      return total;
    }).sort((a, b) => a - b);
    return { low: trials[199], mid: median(trials)!, high: trials[1799] };
  }
  const errors: { error: number; baseline: number; covered: number }[] = [];
  for (let i = 4; i + weeks <= history.length; i++) {
    const predicted = simulate(history.slice(0, i));
    const observed = history.slice(i, i + weeks).reduce((a, b) => a + b, 0);
    errors.push({
      error: Math.abs(predicted.mid - observed),
      baseline: Math.abs(history[i - 1] * weeks - observed),
      covered: Number(observed >= predicted.low && observed <= predicted.high),
    });
  }
  const average = (key: keyof (typeof errors)[number]) =>
    errors.reduce((acc, e) => acc + e[key], 0) / errors.length;
  const holdout = history.slice(3);
  const mae =
    holdout.reduce(
      (err, actual, i) =>
        err + Math.abs(actual - median(history.slice(0, i + 3))!),
      0,
    ) / holdout.length;
  return {
    history,
    ...simulate(history),
    validation: errors.length
      ? {
          count: errors.length,
          mae: average("error"),
          baseline: average("baseline"),
          coverage: average("covered"),
        }
      : null,
    mae,
    tests: holdout.length,
  };
}

export function guidance(a: Analysis) {
  if (!a.current.length)
    return ["Log production changes to establish a baseline."];
  const observations: string[] = [];
  const failures = a.current.filter((e) => e.recovery !== null);
  if (failures.length) {
    const slowest = failures.reduce((x, y) =>
      x.recovery! > y.recovery! ? x : y,
    );
    observations.push(
      `${failures.length} failed change(s). Review the longest recovery on ${slowest.service} (${display(slowest.recovery, 3)}, ${slowest.id}) in the incident review playbook.`,
    );
  }
  if (a.baseline[1] !== null && a.values[1]! > a.baseline[1])
    observations.push(
      "Median lead time rose. Compare review queues and CI wait times before changing batch sizes.",
    );
  if (!a.previous.length)
    observations.push(
      "No previous deployments recorded. Check data coverage before comparing periods.",
    );
  if (!observations.length)
    observations.push(
      "No failures recorded in this period. Verify recovery readiness with a rollback drill.",
    );
  return observations;
}
