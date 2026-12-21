export type SearchEntry = {
  name: string;
  href: string;
  group: string;
  terms?: string;
};
export function findEntries(rows: SearchEntry[], query: string) {
  const words = query.toLowerCase().trim().split(/\s+/);
  const rank = (item: SearchEntry) =>
    item.name.toLowerCase().startsWith(words[0]) ? 0 : 1;
  return rows
    .filter((item) => {
      const haystack = [item.name, item.group, item.terms]
        .join(" ")
        .toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 20);
}
