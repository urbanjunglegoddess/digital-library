import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  forecast,
  summarize,
  median,
} from "../lib/engineering/metrics.ts";
import { parseCSV, template, csv } from "../lib/engineering/import.ts";
import { analyzePage } from "../lib/engineering/audit.ts";
import {
  publicUrl,
  isPublic,
  fetchPage,
} from "../lib/engineering/fetch-page.ts";
import { calculators } from "../lib/engineering/calculators.ts";

const rows = parseCSV(template, []);
test("medians, mixed outcomes and missing data", () => {
  assert.equal(median([100, 20, 40, 4]), 30);
  assert.deepEqual(summarize(rows, 7), [2 / 7, 63.5, 50, 12]);
  assert.deepEqual(summarize([], 7), [0, null, null, null]);
  assert.deepEqual(summarize([rows[0]], 1), [1, 92, 0, null]);
});
test("dates align to UTC, exclude later events and include zero days", () => {
  const all = [
    ...rows,
    { ...rows[1], time: "2026-06-23T00:00:00.000Z" },
    { ...rows[0], time: "2026-07-01T00:00:00.000Z" },
  ];
  const a = analyze(all, 7, "2026-06-30");
  assert.equal(a.current.length, 2);
  assert.equal(a.previous.length, 1);
  assert.equal(a.buckets.length, 14);
  assert.equal(a.services.length, 2);
  assert.equal(a.buckets[13].length, 2);
});
test("forecast reproduces constant volume and withholds short histories", () => {
  assert.equal(forecast([1], 1), null);
  const f = forecast(Array(30).fill(2), 4);
  assert.deepEqual([f.low, f.mid, f.high, f.mae], [56, 56, 56, 0]);
});
test("CSV round trip, quotes and formula escaping", () => {
  const edited = [{ ...rows[0], change: 'Fix a, "b" and c', recovery: 0 }];
  assert.deepEqual(parseCSV(csv(edited), []), edited);
  assert.ok(csv([{ ...rows[0], change: "=1+1" }]).includes("'=1+1"));
});
test("CSV errors reject complete batch", () => {
  for (const s of [
    template.replace("92", "-4"),
    template.replace("06-30", "02-30"),
    template.replace("abc1234", "def5678"),
    template.replace("service", "thing"),
  ])
    assert.throws(() => parseCSV(s, []));
  assert.throws(() => parseCSV(template, rows));
});
test("public URL normalization, local targets and redirect checks", async () => {
  assert.equal(publicUrl("example.com#frag").href, "https://example.com/");
  for (const s of [
    "file:///etc/hosts",
    "https://locALHost",
    "https://name:password@example.com",
    "http://site.com:4000",
    "http://example.local",
  ])
    assert.throws(() => publicUrl(s));
  for (const ip of [
    "127.0.0.1",
    "169.254.169.254",
    "::1",
    "::ffff:10.0.0.1",
    "192.168.2.5",
    "100.64.0.2",
    "fe80::1",
    "fc00::1",
    "0.0.0.0",
    "192.0.2.1",
  ])
    assert.equal(isPublic(ip), false, ip);
  assert.equal(isPublic("8.8.8.8"), true);
  await assert.rejects(fetchPage("http://2130706433"), /public/);
  assert.throws(() =>
    publicUrl("//internal.local", new URL("https://example.com")),
  );
});
test("HTML checks preserve evidence without running scripts", () => {
  const page = analyzePage(
    Buffer.from(
      '<html lang="en"><head><title>Test</title><script src="x"></script></head><body><main><h1>Title</h1><img src="x"><label for="x">Name</label><input id="x"><button></button></main></body></html>',
    ),
    "https://example.com",
  );
  assert.equal(page.title, "Test");
  assert.match(
    page.findings.find((f) => f.label === "Image alternatives").evidence,
    /img #1/,
  );
  const failures = page.findings.filter((f) => !f.pass).map((f) => f.label);
  assert.ok(failures.includes("Image alternatives"));
  assert.ok(failures.includes("Parser-blocking scripts"));
  assert.ok(failures.includes("Button and link names"));
  assert.ok(!failures.includes("Form labels"));
  assert.ok(page.components.includes("image"));
});
test("capacity tools handle exhaustion and unstable queues", () => {
  assert.equal(calculators[0].result(99.9, 30, 12), "31.2 minutes remaining");
  assert.match(calculators.at(-1).result(1000, 10, 10), /cannot drain/);
  assert.equal(
    calculators[2].result(500, 240),
    "120 average in-flight requests",
  );
});
import { compareReviews, readLab } from "../lib/engineering/review.ts";
test("only compare the same URL and never treat omitted checks as resolved", () => {
  const url = "https://example.com/";
  const a = analyzePage(Buffer.from("<h1>Start</h1><h3>Skip</h3><img>"), url);
  const b = analyzePage(Buffer.from("<h1>Start</h1><h2>Next</h2>"), url);
  const diff = compareReviews(b, a);
  assert.ok(diff.resolved.includes("Heading order"));
  assert.ok(diff.unmatched.includes("Image alternatives"));
  assert.equal(compareReviews(b, { ...a, url: url + "blog" }), null);
  const lab = {
    finalUrl: url,
    fetchTime: new Date().toISOString(),
    configSettings: { formFactor: "mobile" },
    categories: { performance: { score: 0.9 } },
    audits: { "largest-contentful-paint": { numericValue: 2500 } },
  };
  assert.equal(readLab(lab, url).lcp, 2500);
  assert.throws(() => readLab(lab, url + "other"));
});

import { impact, readEvidence } from "../lib/engineering/evidence.ts";
import { playbooks } from "../lib/engineering/playbooks.ts";
test("trace dependency impact and cycles without looping", () => {
  const map = impact(
    "web -> api\napi -> db | engineering\ndb -> api\nworker -> web\nlogs",
    "api",
  );
  assert.deepEqual(map.indirect, ["worker"]);
  assert.equal(map.cycle, true);
  assert.equal(map.owner, "engineering");
  assert.ok(map.nodes.includes("logs"));
  assert.equal(
    playbooks.filter((b) => b.area.startsWith("Lifecycle")).length,
    15,
  );
});
test("GitHub import pages and deduplicates release and run IDs separately", async () => {
  const read = () =>
    readEvidence("org/app", async (url) =>
      Response.json(
        url.includes("actions")
          ? { workflow_runs: [{ id: 1, name: "CI", status: "queued" }] }
          : url.endsWith("page=1")
            ? Array(30).fill({ id: 1, tag_name: "v1" })
            : [{ id: 2, tag_name: "v2" }],
      ),
    );
  assert.equal((await read()).length, 3);
  assert.deepEqual(await read(), await read());
  for (const status of [403, 404, 429])
    await assert.rejects(
      readEvidence("org/app", async () => new Response(null, { status })),
    );
  await assert.rejects(readEvidence("org/.."));
});
test("rolling backtests use only earlier weeks and compare equal horizons", () => {
  const series = Array(56).fill(2);
  const validation = forecast(series, 2).validation;
  assert.deepEqual(validation, { count: 3, mae: 0, coverage: 1, baseline: 0 });
  assert.equal(
    forecast([...series, ...Array(7).fill(10)], 1).validation.mae,
    56 / 5,
  );
  assert.equal(forecast([...series, NaN], 1), null);
  assert.equal(forecast(series, 8).validation, null);
});
test("capacity calculations use decimal units and round replicas up", () => {
  const calc = (title) => calculators.find((c) => c.title === title).result;
  assert.equal(calc("Replica sizing")(1000, 200, 70), "8 replicas");
  assert.equal(calc("Load headroom")(100, 120), "-20% spare capacity");
  assert.equal(calc("Budget burn")(99.9, 0.5), "5× burn rate");
  assert.equal(calc("Network transfer")(25, 100), "2,000 seconds");
});

import { itemSchema, releaseChecks } from "../lib/engineering/work.ts";
test("release runs preserve earlier evidence and require proof", () => {
  const one = releaseChecks("one");
  assert.equal(
    itemSchema.safeParse({ ...one[0], status: "Verified" }).success,
    false,
  );
  one[0] = itemSchema.parse({
    ...one[0],
    status: "Verified",
    evidence: "build 123",
  });
  const two = releaseChecks("two");
  assert.notEqual(one[0].id, two[0].id);
  assert.equal(two[0].status, "Open");
  assert.equal(one[0].evidence, "build 123");
});
