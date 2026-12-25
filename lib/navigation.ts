/**
 * Destination names, in one place (roadmap #30).
 *
 * The library rail (components/site/AppShell.tsx) and the engineering
 * workbench (components/engineering/Workbench.tsx) are separate shells, but a
 * destination must be called the same thing in both. Each shell adds its own
 * icons and grouping; the label, hint and URL come from here.
 * Never label anything just "Library".
 */
export interface Destination {
  href: string;
  label: string;
  hint: string;
}

export const DESTINATIONS = {
  engineering: { href: "/", label: "Engineering", hint: "Projects & delivery" },
  library: { href: "/library", label: "Library overview", hint: "What the library holds" },
  analyzer: { href: "/engineering/analyzer", label: "Website Analyzer", hint: "Review a public page" },
  portal: { href: "/portal", label: "Portal", hint: "Where items move" },
  dashboard: { href: "/dashboard", label: "Dashboard", hint: "Where items report" },
  knowledge: { href: "/knowledge", label: "Knowledge Hub", hint: "Component catalog" },
  reference: { href: "/reference", label: "Reference", hint: "Styles & taxonomies" },
  dictionary: { href: "/dictionary", label: "Dictionary", hint: "Terms & definitions" },
  search: { href: "/search", label: "Search", hint: "Find anything" },
  templates: { href: "/templates", label: "Template Hub", hint: "Starters & kits" },
  build: { href: "/build", label: "Build Hub", hint: "Compose & assemble" },
  workspace: { href: "/workspace", label: "Workspace", hint: "Playground & saved work" },
  settings: { href: "/settings", label: "Settings", hint: "Account & config" },
} as const satisfies Record<string, Destination>;

export type DestinationKey = keyof typeof DESTINATIONS;

/** The seven library hubs, reachable from both shells. */
export const HUB_KEYS = [
  "knowledge",
  "reference",
  "dictionary",
  "search",
  "templates",
  "build",
  "workspace",
] as const satisfies readonly DestinationKey[];
