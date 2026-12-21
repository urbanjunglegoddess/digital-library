import { getCurrentUser } from "@/lib/auth";
import { projectZip } from "@/lib/studio/package";
import { configSchema } from "@/lib/studio/brief";

export async function POST(req: Request) {
  if (!(await getCurrentUser()))
    return Response.json(
      { error: "Sign in to export a complete project." },
      { status: 401 },
    );
  const input = await req.text();
  if (input.length > 64000)
    return Response.json(
      { error: "Reduce the project settings." },
      { status: 413 },
    );
  const config = configSchema.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(input))
      .catch(() => null),
  );
  if (!config.success)
    return Response.json(
      { error: "Check all form settings." },
      { status: 422 },
    );
  const bytes = await projectZip(config.data);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="client-intake.zip"',
      "Cache-Control": "private, no-store",
    },
  });
}
