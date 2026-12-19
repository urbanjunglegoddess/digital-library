import { analyzePage } from "@/lib/engineering/audit";
import { fetchPage, PageError } from "@/lib/engineering/fetch-page";

export const runtime = "nodejs";
export const maxDuration = 20;

async function readUrl(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(request.headers.get("content-length")) > 8192
  )
    return;
  const reader = request.body?.getReader();
  if (!reader) return;
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 8192) {
      await reader.cancel();
      return;
    }
    chunks.push(value);
  }
  const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (typeof input?.url === "string" && input.url.length <= 2048)
    return input.url.trim();
}

// Per-instance protection. Network-wide quotas belong at the hosting edge.
const requests = new Map<string, number[]>();
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && request.headers.get("sec-fetch-site") === "cross-site")
    return Response.json(
      { error: "Submit the URL from the analyzer." },
      { status: 403 },
    );
  const key = process.env.VERCEL
    ? (request.headers.get("x-vercel-forwarded-for") ?? "shared")
    : "shared";
  const now = Date.now();
  for (const [k, list] of requests)
    if (list.at(-1)! <= now - 60000) requests.delete(k);
  const recent = (requests.get(key) ?? []).filter((n) => n > now - 60000);
  if (recent.length >= 20 || requests.size > 10000)
    return Response.json(
      { error: "Too many reviews. Retry in one minute." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  requests.set(key, [...recent, now]);
  const input = await readUrl(request).catch(() => null);
  if (!input)
    return Response.json(
      { error: "Enter a public website URL." },
      { status: 400 },
    );
  try {
    const { url, body } = await fetchPage(input);
    return Response.json(analyzePage(body, url), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof PageError
            ? e.message
            : "Unable to read this page. Check the address or try another public website.",
      },
      { status: 422 },
    );
  }
}
