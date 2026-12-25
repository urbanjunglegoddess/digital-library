import type { SearchEntry } from "@/lib/engineering/find";

/**
 * Loading the universal search index (roadmap #32), with an offline fallback.
 * The last good copy is kept in localStorage, so search still works when the
 * network is gone. Owner-only records come from the private APIs and are kept
 * in memory only: they never reach the public index or the offline copy.
 */
export const INDEX_KEY = "dal.search-index.v1";

export type IndexResult = {
  entries: SearchEntry[];
  source: "network" | "saved";
};

type Store = Pick<Storage, "getItem" | "setItem">;

function valid(data: unknown): SearchEntry[] | null {
  const entries = (data as { entries?: unknown })?.entries;
  if (!Array.isArray(entries)) return null;
  const ok = entries.filter(
    (e): e is SearchEntry =>
      !!e && typeof e.name === "string" && typeof e.href === "string" && typeof e.group === "string",
  );
  return ok.length ? ok.map(({ name, href, group, terms }) => ({ name, href, group, terms })) : null;
}

export async function loadIndex(
  fetcher: typeof fetch = fetch,
  storage: Store | null = typeof localStorage === "undefined" ? null : localStorage,
): Promise<IndexResult> {
  try {
    const res = await fetcher("/search-index.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    const entries = valid(await res.json());
    if (!entries) throw new Error("bad index");
    try {
      storage?.setItem(INDEX_KEY, JSON.stringify({ entries }));
    } catch {
      // A full store only costs the offline copy; search itself still works.
    }
    return { entries, source: "network" };
  } catch (err) {
    let saved: SearchEntry[] | null = null;
    try {
      saved = valid(JSON.parse(storage?.getItem(INDEX_KEY) ?? "null"));
    } catch {}
    if (saved) return { entries: saved, source: "saved" };
    throw err;
  }
}

/** The signed-in viewer's own saved templates and collections. */
export async function loadPrivate(fetcher: typeof fetch = fetch): Promise<SearchEntry[]> {
  const me = await fetcher("/api/auth/me").then((r) => (r.ok ? r.json() : null));
  if (!me?.signed_in) return [];
  const [templates, collections] = await Promise.all([
    fetcher("/api/templates").then((r) => (r.ok ? r.json() : { templates: [] })),
    fetcher("/api/collections").then((r) => (r.ok ? r.json() : { collections: [] })),
  ]);
  return [
    ...((templates.templates ?? []) as { name: string; description?: string }[]).map((t) => ({
      name: t.name,
      href: "/templates",
      group: "Your template",
      terms: t.description ?? "",
      private: true,
    })),
    ...((collections.collections ?? []) as { name: string }[]).map((c) => ({
      name: c.name,
      href: "/account",
      group: "Your collection",
      private: true,
    })),
  ];
}
