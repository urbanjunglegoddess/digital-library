import "server-only";
import { getAllComponents } from "./content";
import { getAllTerms } from "./dictionary";
import { getAllReference } from "./reference";
import { playbooks } from "./engineering/playbooks";
import { ALL_STYLES, STYLE_NAMES } from "./styles";

export function workspaceIndex() {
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
