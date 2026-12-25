import "server-only";
import { getAllComponents } from "./content";
import { getAllTerms } from "./dictionary";
import { getAllReference } from "./reference";
import { playbooks } from "./engineering/playbooks";
import { ALL_STYLES, STYLE_NAMES } from "./styles";
import { views } from "./engineering/routes";
import { DESTINATIONS } from "./navigation";
import type { SearchEntry } from "./engineering/find";

/** Every place and tool you can open, for universal search (roadmap #32). */
export function toolIndex(): SearchEntry[] {
  const seen = new Set<string>();
  const out: SearchEntry[] = [];
  for (const d of Object.values(DESTINATIONS)) {
    seen.add(d.href);
    out.push({ name: d.label, href: d.href, group: "Hub", terms: d.hint });
  }
  for (const [key, name] of Object.entries(views)) {
    const href = key === "overview" ? "/" : "/engineering/" + key;
    if (seen.has(href)) continue;
    out.push({ name, href, group: "Tool", terms: "engineering " + key });
  }
  return out;
}

/** The public search index: published content only, nothing per-user. */
export function workspaceIndex(): SearchEntry[] {
  return [
    ...getAllComponents().map((c) => ({
      name: c.name,
      href: "/knowledge/" + c.slug,
      group: "Component",
      terms: [
        c.category,
        ...c.tags,
        ...(c.snippets ?? []).map((s) => s.language),
      ].join(" "),
    })),
    ...getAllTerms()
      .filter((t) => t.status !== "drafting")
      .map((t) => ({
        name: t.term,
        href: "/dictionary/" + t.slug,
        group: "Dictionary",
        terms: [t.domain, ...t.aliases, ...t.tags].join(" "),
      })),
    ...getAllReference().map((t) => ({
      name: t.title,
      href: "/reference/" + t.slug,
      group: t.group,
      terms: t.summary,
    })),
    ...playbooks.map((t) => ({
      name: t.title,
      href: "/engineering/playbooks?book=" + encodeURIComponent(t.title),
      group: "Playbook",
      terms: [t.area, t.intro, ...t.fields.flat()].join(" "),
    })),
    ...ALL_STYLES.map((k) => ({
      name: STYLE_NAMES[k],
      href: "/workspace?skin=" + k,
      group: "Style",
      terms: k,
    })),
    ...["signup", "landing-hero", "contact", "dashboard"].map((key) => ({
      name: key.replace("-", " ") + " template",
      href: "/templates?template=" + key,
      group: "Starter",
      terms: "template",
    })),
  ];
}
