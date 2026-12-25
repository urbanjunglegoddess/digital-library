import type { MetadataRoute } from "next";
import { getAllComponents } from "@/lib/content";
import { getAllReference } from "@/lib/reference";
import { getAllTerms } from "@/lib/dictionary";
import { SITE_URL } from "@/lib/site";
import { views } from "@/lib/engineering/routes";

/**
 * sitemap.xml — every publicly indexable page.
 *
 * Built from the MDX content layer rather than from Supabase so the sitemap is
 * generated at build time with no database round trip, and so it can never list
 * a page that has no document behind it.
 *
 * Account-only and auth routes are deliberately absent; robots.ts disallows
 * them too.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = (
    [
      { path: "/", changeFrequency: "weekly", priority: 1 },
      { path: "/library", changeFrequency: "weekly", priority: 0.8 },
      { path: "/knowledge", changeFrequency: "weekly", priority: 0.9 },
      { path: "/search", changeFrequency: "weekly", priority: 0.8 },
      { path: "/reference", changeFrequency: "monthly", priority: 0.7 },
      { path: "/reference/themes", changeFrequency: "monthly", priority: 0.5 },
      { path: "/dictionary", changeFrequency: "weekly", priority: 0.7 },
      { path: "/templates", changeFrequency: "monthly", priority: 0.6 },
      { path: "/build", changeFrequency: "monthly", priority: 0.6 },
      { path: "/workspace", changeFrequency: "monthly", priority: 0.5 },
      { path: "/portal", changeFrequency: "monthly", priority: 0.5 },
      // /dashboard is per-user and noindex — omitted from the sitemap.
    ] as const
  ).map(({ path, changeFrequency, priority }) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));

  const components: MetadataRoute.Sitemap = getAllComponents().map((doc) => ({
    url: `${SITE_URL}/knowledge/${doc.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    // Audited and reusable components are the ones worth ranking hardest for.
    priority: doc.status === "reusable" ? 0.9 : doc.status === "audited" ? 0.8 : 0.7,
  }));

  const references: MetadataRoute.Sitemap = getAllReference().map((doc) => ({
    url: `${SITE_URL}/reference/${doc.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const terms: MetadataRoute.Sitemap = getAllTerms().map((doc) => ({
    url: `${SITE_URL}/dictionary/${doc.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // The overview is "/" (listed above); every other workbench view is its own
  // static page. The workbench's project data is per-browser, so these pages
  // carry the tools, not anyone's data.
  const engineering: MetadataRoute.Sitemap = Object.keys(views)
    .filter((view) => view !== "overview")
    .map((view) => ({
      url: `${SITE_URL}/engineering/${view}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    }));

  return [...staticRoutes, ...engineering, ...components, ...references, ...terms];
}
