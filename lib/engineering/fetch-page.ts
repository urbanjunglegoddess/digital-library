import { lookup } from "node:dns/promises";
import { Agent as HttpAgent, get as httpGet } from "node:http";
import { Agent as HttpsAgent, get as httpsGet } from "node:https";
import ipaddr from "ipaddr.js";

export class PageError extends Error {}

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

async function getPage(url: URL, signal: AbortSignal) {
  const records = await lookup(url.hostname, { all: true, verbatim: true });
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
          ...(agent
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
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("error", reject);
          res.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > 2000000) {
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

export async function fetchPage(input: string) {
  let url = publicUrl(input);
  const signal = AbortSignal.timeout(10000);
  for (let i = 0; i <= 4; i++) {
    const result = await getPage(url, signal);
    if ("body" in result) return { body: result.body, url: url.href };
    url = publicUrl(result.redirect, url);
  }
  throw new PageError("Too many redirects. Try the final page URL.");
}
