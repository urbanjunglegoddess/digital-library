import type { Project } from "./metrics";

/**
 * What the overview suggests next for a project (roadmap #31).
 *
 * Pure so the rules can be tested without a browser: it looks only at what
 * the project already holds (site reviews, a studio brief, requirements,
 * deployments) and returns at most four steps, most useful first.
 */
export type NextAction = {
  key: string;
  label: string;
  detail: string;
  /** A link target, or one of the workbench's own commands. */
  href?: string;
  command?: "projects" | "upload";
};

export type RecentItem = { key: string; label: string; detail: string; href: string };

export const isSample = (p: Pick<Project, "id" | "synthetic">) =>
  p.id === "example" || !!p.synthetic;

const plural = (n: number, one: string, many = one + "s") =>
  n + " " + (n === 1 ? one : many);

export function nextActions(project: Project, limit = 4): NextAction[] {
  const out: NextAction[] = [];
  const site = project.sites?.[0];
  const work = project.work ?? [];

  if (isSample(project))
    out.push({
      key: "own",
      label: "Create your own project",
      detail: "This project holds fictional data. Your own starts empty and stays in this browser.",
      command: "projects",
    });

  if (!site)
    out.push({
      key: "review",
      label: "Review a public page",
      detail: "Check accessibility, metadata and weight, and match the components the page uses.",
      href: "/engineering/analyzer",
    });
  else {
    const failing = site.findings.filter((f) => !f.pass).length;
    if (failing)
      out.push({
        key: "fix",
        label: "Fix " + plural(failing, "finding") + " on " + (site.title || new URL(site.url).hostname),
        detail: "Each finding lists its evidence and a fix.",
        href: "/engineering/analyzer",
      });
    const component = site.components[0];
    if (component)
      out.push({
        key: "component",
        label: "Open " + component.replace(/-/g, " ") + " in the Knowledge Hub",
        detail: "The latest review found this component on the page.",
        href: "/knowledge/" + component,
      });
  }

  if (!project.studio)
    out.push({
      key: "brief",
      label: "Write the client brief",
      detail: "Purpose, audience and style drive the generated build.",
      href: "/engineering/studio",
    });

  const blocked = work.filter((w) => w.status === "Blocked").length;
  const open = work.filter((w) => w.status !== "Verified").length;
  if (!work.length)
    out.push({
      key: "work",
      label: "Add the first requirement",
      detail: "Each requirement carries acceptance criteria and the evidence that verifies it.",
      href: "/engineering/work",
    });
  else if (blocked)
    out.push({
      key: "blocked",
      label: "Unblock " + plural(blocked, "requirement"),
      detail: "Record the decision that unblocks each one.",
      href: "/engineering/work",
    });
  else if (open)
    out.push({
      key: "verify",
      label: "Verify " + plural(open, "open requirement"),
      detail: "A requirement is verified only with evidence.",
      href: "/engineering/work",
    });

  if (!project.events.length)
    out.push({
      key: "deploys",
      label: "Import deployments",
      detail: "A CSV of releases turns on delivery metrics and forecasts.",
      command: "upload",
    });

  return out.slice(0, limit);
}

/** The newest things the project holds, one per kind. */
export function recentWork(project: Project): RecentItem[] {
  const out: RecentItem[] = [];
  const site = project.sites?.[0];
  if (site)
    out.push({
      key: "site",
      label: site.title || site.url,
      detail: "Site review · " + site.at.slice(0, 10),
      href: "/engineering/analyzer",
    });
  if (project.studio)
    out.push({
      key: "studio",
      label: project.studio.config.title || "Client brief",
      detail: "Studio brief",
      href: "/engineering/studio",
    });
  const work = project.work ?? [];
  if (work.length) {
    const verified = work.filter((w) => w.status === "Verified").length;
    out.push({
      key: "work",
      label: work[work.length - 1].requirement,
      detail: verified + " of " + plural(work.length, "requirement") + " verified",
      href: "/engineering/work",
    });
  }
  const last = [...project.events].sort((x, y) => y.time.localeCompare(x.time))[0];
  if (last)
    out.push({
      key: "deploy",
      label: last.change,
      detail: "Deployment · " + last.service + " · " + last.time.slice(0, 10),
      href: "/engineering/deployments",
    });
  return out;
}

/** How much of the library this project already draws on. */
export function libraryProgress(project: Project, catalog: { href: string; group: string }[]) {
  const components = catalog.filter((c) => c.group === "Component");
  const known = new Set(components.map((c) => c.href.replace("/knowledge/", "")));
  const used = new Set(
    (project.sites ?? []).flatMap((s) => s.components).filter((slug) => known.has(slug)),
  );
  return {
    components: components.length,
    terms: catalog.filter((c) => c.group === "Dictionary").length,
    playbooks: catalog.filter((c) => c.group === "Playbook").length,
    used: [...used],
  };
}
