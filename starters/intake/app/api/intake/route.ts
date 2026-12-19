import { validate, record } from "./store";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const reject = (status: number) => Response.json({ ok: false }, { status });
  if (request.headers.get("sec-fetch-site") === "cross-site")
    return reject(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reject(415);
  if (Number(request.headers.get("content-length")) > 20000) return reject(413);
  const reader = request.body?.getReader();
  if (!reader) return reject(400);
  const chunks: Uint8Array[] = [];
  let n = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > 20000) {
      await reader.cancel();
      return reject(413);
    }
    chunks.push(value);
  }
  let data;
  try {
    data = validate(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch {
    return reject(400);
  }
  if (!data) return reject(422);
  try {
    const id = await record(process.env.INTAKE_DIRECTORY || "./data", data);
    return Response.json(
      { ok: true, id },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return reject(503);
  }
}
