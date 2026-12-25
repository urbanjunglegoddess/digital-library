/**
 * Universal search ranking (roadmap #32). Client-safe and dependency-free so
 * the same function runs in the palette, in tests and offline.
 *
 * An entry matches when every query word is found in its name, group or terms
 * (tags, languages, category). Whole-name and name-prefix matches rank first,
 * then word-prefix matches in the name, then matches anywhere.
 */
export type SearchEntry = {
  name: string;
  href: string;
  group: string;
  terms?: string;
  /** Visible only to the signed-in owner; never part of the public index. */
  private?: boolean;
};

type Prepared = { entry: SearchEntry; name: string; hay: string };
const cache = new WeakMap<SearchEntry[], Prepared[]>();

function prepare(rows: SearchEntry[]) {
  let p = cache.get(rows);
  if (!p) {
    p = rows.map((entry) => ({
      entry,
      name: entry.name.toLowerCase(),
      hay: (entry.name + " " + entry.group + " " + (entry.terms ?? "")).toLowerCase(),
    }));
    cache.set(rows, p);
  }
  return p;
}

export function findEntries(rows: SearchEntry[], query: string, limit = 20) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const first = words[0];
  const scored: { e: SearchEntry; s: number }[] = [];
  for (const r of prepare(rows)) {
    if (!words.every((w) => r.hay.includes(w))) continue;
    const s =
      r.name === query.toLowerCase().trim()
        ? 0
        : r.name.startsWith(first)
          ? 1
          : (" " + r.name).includes(" " + first)
            ? 2
            : r.name.includes(first)
              ? 3
              : 4;
    scored.push({ e: r.entry, s });
  }
  return scored
    .sort((a, b) => a.s - b.s || a.e.name.length - b.e.name.length)
    .slice(0, limit)
    .map((x) => x.e);
}
