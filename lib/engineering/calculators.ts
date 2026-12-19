type Calculator = {
  title: string;
  fields: [string, number, number, number?][];
  formula: string;
  result: (...values: number[]) => string;
};
const number = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 3 });
export const calculators: Calculator[] = [
  {
    title: "Error budget",
    fields: [
      ["Availability target (%)", 99.9, 0, 100],
      ["Window (days)", 30, 1],
      ["Downtime (minutes)", 12, 0],
    ],
    formula:
      "Window in minutes × (1 − target / 100) − observed downtime. Assumes a time-based SLO.",
    result: (target, days, down) => {
      if (down > days * 1440)
        return "Downtime cannot exceed the measurement window.";
      const budget = days * 1440 * (1 - target / 100) - down;
      return (
        number(Math.abs(budget)) +
        " minutes " +
        (budget < -1e-8 ? "over budget" : "remaining")
      );
    },
  },
  {
    title: "Peak throughput",
    fields: [
      ["Requests per day", 12000000, 0],
      ["Peak multiplier", 3, 1],
    ],
    formula:
      "Daily requests ÷ 86,400 × peak multiplier. Check burst assumptions against real traffic.",
    result: (n, m) => number((n / 86400) * m) + " requests/sec at peak",
  },
  {
    title: "Concurrency",
    fields: [
      ["Requests per second", 500, 0],
      ["Mean latency (ms)", 240, 0],
    ],
    formula:
      "Little’s law. Average rate × mean time in seconds for a stable system.",
    result: (n, t) => number((n * t) / 1000) + " average in-flight requests",
  },
  {
    title: "Storage growth",
    fields: [
      ["Writes per day", 100000, 0],
      ["Record size (kB)", 20, 0],
      ["Retention (days)", 90, 1],
      ["Copies", 3, 1],
    ],
    formula:
      "Writes × record size × retention × copies. Decimal GB before indexes, compression and backups.",
    result: (n, k, d, c) => number((n * k * d * c) / 1000000) + " GB stored",
  },
  {
    title: "Cache offload",
    fields: [
      ["Requests per second", 850, 0],
      ["Hit rate (%)", 88, 0, 100],
    ],
    formula: "Requests × miss rate. Assumes one origin request per miss.",
    result: (r, p) => number(r * (1 - p / 100)) + " origin requests/sec",
  },
  {
    title: "Compute cost",
    fields: [
      ["Instances", 6, 1],
      ["USD per instance-hour", 0.12, 0],
      ["Hours per instance", 730, 0],
    ],
    formula:
      "Instances × hourly rate × runtime. Excludes networking, storage and discounts.",
    result: (i, c, h) => "$" + number(i * c * h) + " estimated compute",
  },
  {
    title: "Serial availability",
    fields: [
      ["Service A (%)", 99.95, 0, 100],
      ["Service B (%)", 99.9, 0, 100],
      ["Service C (%)", 99.99, 0, 100],
    ],
    formula:
      "Product of the availability fractions. Assumes all three services are required and fail independently.",
    result: (a, b, c) =>
      number((a * b * c) / 10000) + "% combined availability",
  },
  {
    title: "Queue drain",
    fields: [
      ["Backlog", 12000, 0],
      ["Incoming jobs/sec", 50, 0],
      ["Processed jobs/sec", 80, 0],
    ],
    formula:
      "Backlog ÷ (processing rate − incoming rate), assuming constant rates.",
    result: (b, i, o) =>
      b === 0
        ? "Empty"
        : i >= o
          ? "Queue cannot drain at these rates"
          : number(b / (o - i)) + " seconds to empty",
  },
];
