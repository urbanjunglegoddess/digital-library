import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { demoZip } from "@/lib/studio/demo-package";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await getCurrentUser())) redirect("/login?next=/engineering/history");
  return new Response(new Uint8Array(await demoZip()), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="northstar-demo.zip"',
      "Cache-Control": "private, no-store",
    },
  });
}
