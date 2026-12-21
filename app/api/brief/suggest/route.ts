import { suggest } from "@/lib/studio/brief";
export async function POST(req: Request) {
  try {
    const data = await req.text();
    if (data.length > 8192)
      return Response.json({ error: "Brief too long." }, { status: 413 });
    return Response.json(suggest(JSON.parse(data)), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json(
      { error: "Describe your project in 8 to 3,000 characters." },
      { status: 422 },
    );
  }
}
