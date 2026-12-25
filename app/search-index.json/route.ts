import { NextResponse } from "next/server";
import { toolIndex, workspaceIndex } from "@/lib/workspace-index";

/**
 * The universal search index (roadmap #32), generated at build time and served
 * as a static file. It holds published catalog content and public tools only:
 * per-user records (saved templates, collections) are fetched separately by
 * the palette, from the owner-scoped APIs, and never cached here.
 */
export const dynamic = "force-static";

export function GET() {
  return NextResponse.json({ version: 1, entries: [...toolIndex(), ...workspaceIndex()] });
}
