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

export async function POST(request: Request) {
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
