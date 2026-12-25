/**
 * What "published" means, in one place (roadmap #27).
 *
 * A component is public once its status reaches the shippable end of the
 * ladder. The MDX catalog, the sitemap, the Build/Template Hub trays, the export
 * route's allow-list and the dashboard all read this. The database applies the
 * same rule in its RLS policies (supabase/migrations/0001_init.sql), and
 * tests/publication.test.mjs fails if the two ever disagree.
 *
 * Drafts (idea, drafting) never reach a static page. Admins see them only
 * through RLS-checked queries, which run per request and are never cached
 * publicly.
 */
import type { ComponentStatus } from "./supabase/types";

export const STATUS_LADDER = ["idea", "drafting", "built", "audited", "reusable"] as const satisfies readonly ComponentStatus[];
export const PUBLISHED_STATUSES = ["built", "audited", "reusable"] as const satisfies readonly ComponentStatus[];

export function isPublished(status: string | null | undefined): boolean {
  return (PUBLISHED_STATUSES as readonly string[]).includes(status ?? "");
}
