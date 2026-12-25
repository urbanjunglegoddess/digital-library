import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fetchPage, MAX_HTML_BYTES } from "../lib/engineering/fetch-page.ts";

/**
 * Roadmap #28: controlled network fixtures for the URL review. A local server
 * plays every site; `resolve` stands in for DNS, so the real destination checks
 * run against the addresses it returns before any socket opens.
 */
const PUBLIC = [{ address: "93.184.216.34", family: 4 }];
const DNS = {
  "site.example": PUBLIC,
  "other.example": PUBLIC,
  "intranet.example": [{ address: "10.0.0.5", family: 4 }],
  "mixed.example": [PUBLIC[0], { address: "127.0.0.1", family: 4 }],
};
const resolve = async (host) => {
  if (host === "offline.example") throw Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" });
  const records = DNS[host];
  if (!records) throw new Error("ENOTFOUND " + host);
  return records;
};

const seen = [];
let server;
let opts;
before(async () => {
  server = createServer((req, res) => {
    seen.push(`${req.headers.host}${req.url}`);
    const route = {
      "/ok": () => res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end("<title>Fixture</title><h1>Hi</h1>"),
      "/hop": () => res.writeHead(302, { location: "http://other.example/ok" }).end(),
      "/to-private": () => res.writeHead(301, { location: "http://intranet.example/admin" }).end(),
      "/to-localhost": () => res.writeHead(302, { location: "http://localhost/" }).end(),
      "/to-port": () => res.writeHead(302, { location: "http://site.example:8080/" }).end(),
      "/loop": () => res.writeHead(302, { location: "/loop" }).end(),
      "/json": () => res.writeHead(200, { "content-type": "application/json" }).end("{}"),
      "/declared-big": () => res.writeHead(200, { "content-type": "text/html", "content-length": String(MAX_HTML_BYTES + 1) }).end(),
      "/streamed-big": () => {
        res.writeHead(200, { "content-type": "text/html" });
        const chunk = Buffer.alloc(64 * 1024, "a");
        let sent = 0;
        const pump = () => {
          while (sent <= MAX_HTML_BYTES + chunk.length) {
            sent += chunk.length;
            if (!res.write(chunk)) return res.once("drain", pump);
          }
          res.end();
        };
        res.on("error", () => {});
        pump();
      },
      "/hang": () => {}, // never answers
      "/gone": () => res.writeHead(404, { "content-type": "text/html" }).end("nope"),
    }[req.url];
    route ? route() : res.writeHead(500).end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  opts = { resolve, connect: { address: "127.0.0.1", port: server.address().port } };
});
after(() => {
  server.closeAllConnections();
  server.close();
});

test("a public HTML page is read, following a redirect to another public host", async () => {
  const page = await fetchPage("http://site.example/hop", opts);
  assert.equal(page.url, "http://other.example/ok");
  assert.match(page.body.toString(), /Fixture/);
  assert.ok(seen.includes("other.example/ok"), "Host header names the site, not the socket");
});

test("redirects are re-checked at every hop and never reach a private target", async () => {
  const before = seen.length;
  await assert.rejects(fetchPage("http://site.example/to-private", opts), /Only public websites/);
  await assert.rejects(fetchPage("http://site.example/to-localhost", opts), /public HTTP or HTTPS domain/);
  await assert.rejects(fetchPage("http://site.example/to-port", opts), /custom ports/);
  await assert.rejects(fetchPage("http://mixed.example/ok", opts), /Only public websites/);
  // Only the first hop of each redirect was requested; the private ones never were.
  assert.deepEqual(seen.slice(before), ["site.example/to-private", "site.example/to-localhost", "site.example/to-port"]);
});

test("redirect loops, timeouts, non-HTML, oversize and offline fail with a specific reason", async () => {
  await assert.rejects(fetchPage("http://site.example/loop", opts), /Too many redirects/);
  await assert.rejects(fetchPage("http://site.example/hang", { ...opts, timeoutMs: 300 }), /did not respond within 1 second\./);
  await assert.rejects(fetchPage("http://site.example/json", opts), /must return an HTML document/);
  await assert.rejects(fetchPage("http://site.example/gone", opts), /HTTP 404/);
  await assert.rejects(fetchPage("http://site.example/declared-big", opts), /2 MB/);
  await assert.rejects(fetchPage("http://site.example/streamed-big", opts), /2 MB/);
  await assert.rejects(fetchPage("http://offline.example/", opts), /Could not find offline\.example/);
});

test("a fetched page's review matches the schema the workbench saves", async () => {
  const { analyzePage } = await import("../lib/engineering/audit.ts");
  const { siteSchema } = await import("../lib/engineering/storage.ts");
  const page = await fetchPage("http://site.example/ok", opts);
  const review = siteSchema.safeParse(JSON.parse(JSON.stringify(analyzePage(page.body, page.url))));
  assert.ok(review.success, JSON.stringify(review.error?.issues?.slice(0, 3)));
  // Missing fields are rejected, so a truncated answer is never saved.
  const { findings, ...partial } = review.data;
  assert.equal(siteSchema.safeParse(partial).success, false);
});
