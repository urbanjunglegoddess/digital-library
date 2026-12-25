import { lookup } from "node:dns/promises";
import { Agent as HttpAgent, get as httpGet } from "node:http";
import { Agent as HttpsAgent, get as httpsGet } from "node:https";
import ipaddr from "ipaddr.js";

export class PageError extends Error {}

export const MAX_HTML_BYTES = 2_000_000;
export const MAX_REDIRECTS = 4;

type Records = { address: string; family: number }[];
/**
 * Test seams (roadmap #28). Production passes nothing. `resolve` replaces DNS;
 * `connect` sends the socket to a local fixture *after* every destination check
 * has run against the resolved records, so tests exercise the real checks.
 */
export interface FetchOptions {
  timeoutMs?: number;
  resolve?: (hostname: string) => Promise<Records>;
  connect?: { address: string; port: number };
}

const defaultResolve = (hostname: string) => lookup(hostname, { all: true, verbatim: true });

export function publicUrl(input: string, base?: URL) {
  let url: URL;
  try {
    url = new URL(
      !base && !input.includes("://") ? "https://" + input : input,
      base,
    );
  } catch {
    throw new PageError("Enter a public website URL.");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.port ||
    url.username ||
    url.password ||
    !url.hostname.includes(".") ||
    url.href.length > 2048 ||
    /\.(localhost|local|internal|home|lan|arpa)\.?$/i.test(url.hostname)
  ) {
    throw new PageError(
      "Use a public HTTP or HTTPS domain without credentials or custom ports.",
    );
  }
  url.hash = "";
  return url;
}

export function isPublic(address: string) {
  const ip = ipaddr.process(address);
  return (
    ip.range() === "unicast" &&
    (ip.kind() === "ipv4" || ip.match(ipaddr.parse("2000::"), 3))
  );
}

async function getPage(url: URL, signal: AbortSignal, opts: FetchOptions) {
  let records: Records;
  try {
    records = await (opts.resolve ?? defaultResolve)(url.hostname);
  } catch {
    throw new PageError(`Could not find ${url.hostname}. Check the address or your connection.`);
  }
  signal.throwIfAborted();
  if (!records.length || records.some((r) => !isPublic(r.address)))
    throw new PageError("Only public websites can be analyzed.");
  const target = records.find((r) => r.family === 4) ?? records[0];
  const get = url.protocol === "https:" ? httpsGet : httpGet;
  // Opt in only behind a trusted egress proxy that blocks private targets.
  // In that mode the proxy owns the final DNS resolution and connection.
  const Agent = url.protocol === "https:" ? HttpsAgent : HttpAgent;
  const proxyOptions = { keepAlive: false, proxyEnv: process.env };
  const viaProxy = process.env.ANALYZER_TRUST_EGRESS_PROXY === "1";
  if (
    viaProxy &&
    (!process.env.HTTPS_PROXY ||
      !process.env.HTTP_PROXY ||
      Number(process.versions.node.split(".")[0]) < 24)
  )
    throw new PageError("The outbound proxy is not configured.");
  const agent = viaProxy ? new Agent(proxyOptions) : false;
  // Use the validated address for this connection, retaining the hostname for
  // Host and TLS verification. Never forward the visitor's request headers.
  return new Promise<{ redirect: string } | { body: Buffer }>(
    (resolve, reject) => {
      get(
        url,
        {
          signal,
          agent,
          ...(opts.connect
            ? { hostname: opts.connect.address, port: opts.connect.port, servername: url.hostname }
            : {}),
          ...(agent || opts.connect
            ? {}
            : {
                family: target.family,
                lookup: (
                  _host: string,
                  _opts: unknown,
                  cb: (err: null, address: string, family: number) => void,
                ) => cb(null, target.address, target.family),
              }),
          headers: {
            Host: url.host,
            Accept: "text/html,application/xhtml+xml",
            "Accept-Encoding": "identity",
            "User-Agent": "DigitalLibrary/1.0 (HTML review)",
          },
        },
        (res) => {
          const status = res.statusCode ?? 0;
          if (
            [301, 302, 303, 307, 308].includes(status) &&
            res.headers.location
          ) {
            res.destroy();
            return resolve({ redirect: res.headers.location });
          }
          if (
            status < 200 ||
            status > 299 ||
            !/^\s*(text\/html|application\/xhtml\+xml)(;|$)/i.test(
              res.headers["content-type"] ?? "",
            )
          ) {
            res.destroy();
            return reject(
              new PageError(
                status >= 400
                  ? "Website returned HTTP " +
                      status +
                      ". Try another public page."
                  : "The URL must return an HTML document.",
              ),
            );
          }
          if (
            res.headers["content-encoding"] &&
            res.headers["content-encoding"] !== "identity"
          ) {
            res.destroy();
            return reject(
              new PageError("This site requires an unsupported encoding."),
            );
          }
          if (Number(res.headers["content-length"]) > MAX_HTML_BYTES) {
            res.destroy();
            return reject(new PageError("HTML exceeds the 2 MB analysis limit."));
          }
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("error", reject);
          res.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > MAX_HTML_BYTES) {
              reject(new PageError("HTML exceeds the 2 MB analysis limit."));
              res.destroy();
            } else chunks.push(chunk);
          });
          res.on("end", () => resolve({ body: Buffer.concat(chunks) }));
        },
      ).on("error", reject);
    },
  );
}

export async function fetchPage(input: string, opts: FetchOptions = {}) {
  let url = publicUrl(input);
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    // Every hop is re-validated: scheme, host, port, then DNS against private ranges.
    for (let i = 0; i <= MAX_REDIRECTS; i++) {
      const result = await getPage(url, signal, opts);
      if ("body" in result) return { body: result.body, url: url.href };
      url = publicUrl(result.redirect, url);
    }
  } catch (e) {
    if (e instanceof PageError) throw e;
    if (signal.aborted) {
      const secs = Math.max(1, Math.round(timeoutMs / 1000));
      throw new PageError(`The site did not respond within ${secs} second${secs === 1 ? "" : "s"}.`);
    }
    throw new PageError("Could not connect to the site. Check the address or try again.");
  }
  throw new PageError("Too many redirects. Try the final page URL.");
}
