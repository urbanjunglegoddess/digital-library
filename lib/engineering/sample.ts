import { day, type Project, type Deployment } from "./metrics";

// Fixed snapshot so a returning visitor sees the same deployment IDs and dates.
export function example(): Project {
  const services = [
    "api-gateway",
    "web-app",
    "auth-service",
    "worker",
    "payments",
  ];
  const changes = [
    "Update rate limit headers",
    "Fix checkout redirect",
    "Rotate session keys",
    "Batch queue retries",
    "Add invoice metadata",
    "Cache profile reads",
    "Refine empty states",
    "Refresh token expiry",
    "Tune job concurrency",
    "Handle partial refunds",
  ];
  const counts = [
    5, 8, 6, 10, 7, 4, 6, 9, 8, 13, 9, 6, 8, 7, 11, 15, 10, 8, 9, 6, 9, 12, 10,
    14, 11, 8, 10, 14, 12, 16,
  ];
  let seed = 19;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const events: Deployment[] = [];
  for (let i = 0; i < 180; i++) {
    const count = counts[29 - i] ?? Math.round(3 + random() * 8);
    for (let j = 0; j < count; j++) {
      const k = events.length;
      const failed = k === 3 || (k > 6 && random() < (i < 30 ? 0.055 : 0.09));
      events.push({
        id: Math.floor((1 + random()) * 0x8000000)
          .toString(16)
          .slice(-7),
        time: new Date(
          Date.UTC(2026, 5, 30, 19, 42) - i * day - j * 65 * 60000,
        ).toISOString(),
        service: services[k % 5],
        change: changes[k % 10],
        lead: Math.round(
          (i < 30 ? 60 : 110) + random() * 220 + Math.sin(i) * 40,
        ),
        recovery: failed ? Math.round((i < 30 ? 8 : 19) + random() * 34) : null,
      });
    }
  }
  return { id: "example", name: "Orbit Platform", events, notes: {} };
}
