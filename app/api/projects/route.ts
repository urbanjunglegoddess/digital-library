import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { projectSchema } from "@/lib/engineering/storage";

const key = z
  .string()
  .regex(/^[a-zA-Z0-9-]{1,80}$/)
  .refine((s) => s !== "example");
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const failure = (status: number) =>
  reply(
    {
      error:
        status === 401
          ? "Sign in to access private history."
          : status === 409
            ? "Revision conflict. Compare the latest version before saving."
            : status === 503
              ? "Private storage unavailable. Your local work is unchanged."
              : "Check the project and its size (1 MB maximum).",
    },
    status,
  );

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return failure(401);
  const db = await createClient();
  const params = new URL(request.url).searchParams;
  if (params.has("id")) {
    const id = key.safeParse(params.get("id")),
      v = z.coerce.number().int().positive().safeParse(params.get("version"));
    if (!id.success || !v.success) return failure(400);
    const { data, error } = await db
      .from("project_revisions")
      .select("snapshot")
      .eq("owner_id", user.id)
      .eq("project_id", id.data)
      .eq("version", v.data)
      .maybeSingle();
    if (error) return failure(503);
    const snapshot = projectSchema.safeParse(data?.snapshot);
    return snapshot.success
      ? reply({ ...snapshot.data, revision: v.data })
      : failure(404);
  }
  const { data, error } = await db
    .from("project_revisions")
    .select("project_id,version,created_at,name:snapshot->>name")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  return error ? failure(503) : reply(data);
}
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return failure(401);
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type") !== "application/json"
  )
    return failure(403);
  if (Number(request.headers.get("content-length")) > 1048576)
    return failure(413);
  const parsed = projectSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (
    !parsed.success ||
    parsed.data.synthetic ||
    !key.safeParse(parsed.data.id).success
  )
    return failure(422);
  const { revision = 0, ...snapshot } = parsed.data;
  if (Buffer.byteLength(JSON.stringify(snapshot)) > 1048576)
    return failure(413);
  const db = await createClient();
  const { data: latest, error } = await db
    .from("project_revisions")
    .select("version")
    .eq("owner_id", user.id)
    .eq("project_id", snapshot.id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return failure(503);
  if ((latest?.version ?? 0) !== revision) return failure(409);
  const version = revision + 1;
  const write = await db
    .from("project_revisions")
    .insert({ project_id: snapshot.id, version, snapshot });
  return write.error
    ? failure(
        write.error.code === "23505"
          ? 409
          : write.error.code === "23514"
            ? 413
            : 503,
      )
    : reply({ version }, 201);
}
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return failure(401);
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type") !== "application/json"
  )
    return failure(403);
  const id = key.safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return failure(400);
  const db = await createClient();
  const { error } = await db
    .from("project_revisions")
    .delete()
    .eq("owner_id", user.id)
    .eq("project_id", id.data);
  return error ? failure(503) : reply({ ok: true });
}
