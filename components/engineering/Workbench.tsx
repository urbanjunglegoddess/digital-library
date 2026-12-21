"use client";
import { findEntries, type SearchEntry } from "@/lib/engineering/find";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  ScanLine,
  Rocket,
  Server,
  ChartNoAxesCombined,
  FileText,
  BookOpen,
  Calculator,
  SquareTerminal,
  Blocks,
  PanelsTopLeft,
  CodeXml,
  Hammer,
  PanelLeft,
  Search,
  Menu,
  Box,
  ChevronDown,
  CircleHelp,
  CalendarDays,
  Download,
  Plus,
  Check,
  Settings2,
  HardDrive,
  Layers,
  ArrowUpRight,
  Upload,
  Trash2,
} from "lucide-react";
import { views, type View } from "@/lib/engineering/routes";
import {
  analyze,
  dateKey,
  type Deployment,
  type Project,
} from "@/lib/engineering/metrics";
import { storeSchema } from "@/lib/engineering/storage";
import { example } from "@/lib/engineering/sample";
import { download, Modal, type Context } from "./shared";
import { Overview, Deployments, Services, Forecast } from "./Delivery";
import { Client } from "./Client";
import { Work } from "./Work";
import { History } from "./History";
import { Intelligence } from "./Intelligence";
import { Studio } from "./Studio";
import { Website } from "./Website";
import { Entry } from "./Entry";
import { Playbooks, Reports, report } from "./Reviews";
import { Calculators, DevTools } from "./Tools";
import "@fontsource-variable/inter/index.css";
import "@/styles/engineering.css";

const groups = [
  {
    name: "Workspace",
    items: [
      ["/", views.overview, LayoutDashboard],
      ["/engineering/work", views.work, Check],
      ["/engineering/history", views.history, HardDrive],
      ["/engineering/studio", views.studio, PanelsTopLeft],
      ["/engineering/analyzer", views.analyzer, ScanLine],
      ["/engineering/deployments", views.deployments, Rocket],
      ["/engineering/services", views.services, Server],
      ["/engineering/intelligence", views.intelligence, Layers],
      ["/engineering/forecast", views.forecast, ChartNoAxesCombined],
      ["/engineering/reports", views.reports, FileText],
      ["/engineering/client", views.client, Download],
    ],
  },
  {
    name: "Toolkit",
    items: [
      ["/engineering/playbooks", views.playbooks, BookOpen],
      ["/engineering/calculators", views.calculators, Calculator],
      ["/engineering/tools", views.tools, SquareTerminal],
    ],
  },
  {
    name: "Library",
    items: [
      // Same labels as the library rail (components/site/AppShell.tsx), so a
      // destination is called one thing wherever you reach it from.
      ["/knowledge", "Knowledge Hub", Blocks],
      ["/templates", "Template Hub", PanelsTopLeft],
      ["/workspace", "Workspace", CodeXml],
      ["/build", "Build Hub", Hammer],
    ],
  },
] as const;
const storageKey = "dal.engineering.v1";
type Store = { projects: Project[]; id: string; days: number; end: string };
type Props = { view: View; catalog: SearchEntry[] };
function initial(): Store {
  return { projects: [example()], id: "example", days: 30, end: "" };
}
type Dialog =
  | "projects"
  | "search"
  | "dates"
  | "help"
  | "log"
  | "upload"
  | "settings"
  | "nav"
  | null;
const pages = {
  overview: Overview,
  client: Client,
  work: Work,
  history: History,
  intelligence: Intelligence,
  studio: Studio,
  deployments: Deployments,
  services: Services,
  forecast: Forecast,
  reports: Reports,
  playbooks: Playbooks,
  calculators: Calculators,
  tools: DevTools,
};

export function Workbench({ view, catalog }: Props) {
  const [store, set] = useState(initial);
  const latest = useRef(store);
  const persisted = useRef<string | null | undefined>(undefined);
  const [ready, mount] = useState(false);
  const [warning, warn] = useState("");
  const [dialog, open] = useState<Dialog>(null);
  const [collapsed, collapse] = useState(false);
  const [query, search] = useState("");
  const [event, edit] = useState<Deployment>();
  const [confirm, ask] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed: Store = storeSchema.parse(JSON.parse(raw));
        if (!parsed.projects.some((p) => p.id === parsed.id)) throw Error();
        latest.current = parsed;
        set(parsed);
      }
      persisted.current = raw;
      collapse(localStorage.getItem("dal.compact") === "true");
    } catch {
      warn("Could not read browser storage. Export your work before leaving.");
    }
    if (new URLSearchParams(location.search).has("search")) open("search");
    mount(true);
    function shortcut(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        search("");
        open("search");
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  function save(patch: Partial<Store>) {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    set(next);
    try {
      if (persisted.current !== localStorage.getItem(storageKey)) {
        warn(
          "Browser data changed or needs recovery. Download your work before reloading. The original data has been preserved.",
        );
        return;
      }
      const raw = JSON.stringify(next);
      localStorage.setItem(storageKey, raw);
      persisted.current = raw;
      warn("");
    } catch {
      warn(
        "Changes are only in memory. Storage unavailable or full. Export before leaving.",
      );
    }
  }
  const project = store.projects.find((p) => p.id === store.id)!;
  function update(patch: Partial<Project>) {
    save({
      projects: latest.current.projects.map((p) =>
        p.id === store.id ? { ...p, ...patch } : p,
      ),
    });
  }
  const a = analyze(project.events, store.days, store.end);
  function close() {
    open(null);
    ask(false);
  }
  const ctx: Context = {
    project,
    update,
    a,
    restore: (incoming, copy) => {
      const existing = latest.current.projects;
      const duplicate = copy || existing.some((p) => p.id === incoming.id);
      const restored = duplicate
        ? {
            ...incoming,
            synthetic: incoming.id === "example" || incoming.synthetic,
            id: crypto.randomUUID(),
            revision: 0,
            name: incoming.name.slice(0, 42) + " (copy)",
          }
        : incoming;
      save({ id: restored.id, end: "", projects: [...existing, restored] });
    },
    inspect: (e) => {
      edit(e);
      open("log");
    },
    add: () => {
      edit(undefined);
      open("log");
    },
    upload: () => open("upload"),
  };
  const Page = view === "analyzer" ? null : pages[view];
  const dated = [
    "overview",
    "deployments",
    "services",
    "forecast",
    "reports",
  ].includes(view);
  const nav = (
    <>
      {groups.map((group) => (
        <div key={group.name}>
          <div className="en-heading">{group.name}</div>
          {group.items.map(([href, name, Icon]) => (
            <Link
              key={href}
              href={href}
              title={name}
              aria-label={name}
              onClick={close}
              aria-current={name === views[view] ? "page" : undefined}
            >
              <Icon />
              <span>{name}</span>
            </Link>
          ))}
        </div>
      ))}
      <div className="en-bottom">
        <Link
          href="/library"
          title="Library overview"
          aria-label="Library overview"
        >
          <Layers />
          <span>Library overview</span>
          <ArrowUpRight />
        </Link>
        <button
          title="Project settings"
          aria-label="Project settings"
          onClick={() => open("settings")}
        >
          <Settings2 />
          <span>Project settings</span>
        </button>
      </div>
    </>
  );
  const results = findEntries(
    [
      ...groups.flatMap((g) =>
        g.items.map(([href, name]) => ({ href, name, group: g.name })),
      ),
      ...catalog,
    ],
    query,
  );
  return (
    <div className={"eng" + (collapsed ? " en-small" : "")}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="en-side">
        <Link className="en-brand" href="/" aria-label="Digital Asset Library">
          <svg
            width="34"
            height="34"
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2 24.5 18 33l16-8.5-5-2.8-11 5.9-11-5.9Z"
              fill="#28a588"
            />
            <path
              d="M2 17.5 18 26l16-8.5-5-2.8-11 5.9-11-5.9Z"
              fill="#44d7ac"
            />
            <path d="M2 10.5 18 2l16 8.5L18 19Z" fill="#78f6cf" />
          </svg>
          <span>Digital Asset Library</span>
        </Link>
        <nav aria-label="Engineering">{nav}</nav>
      </aside>
      <div className="en-main">
        <header className="en-top">
          <div className="en-flex">
            <button
              className="en-icon en-menu"
              aria-label="Open navigation"
              onClick={() => open("nav")}
            >
              <Menu />
            </button>
            <button
              className="en-icon en-collapse"
              aria-label="Toggle sidebar"
              onClick={() => {
                collapse(!collapsed);
                try {
                  localStorage.setItem("dal.compact", String(!collapsed));
                } catch {}
              }}
            >
              <PanelLeft />
            </button>
            <i />
            <button
              className="en-project en-flex"
              onClick={() => open("projects")}
            >
              <Box />
              <strong>{project.name}</strong>
              <ChevronDown />
            </button>
            {(project.id === "example" || project.synthetic) && (
              <span className="en-sample">Sample</span>
            )}
          </div>
          <div className="en-flex">
            <button
              aria-label="Search workspace"
              className="en-search en-flex"
              onClick={() => {
                search("");
                open("search");
              }}
            >
              <Search />
              <span>Search workspace</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              aria-label="Help"
              className="en-icon"
              onClick={() => open("help")}
            >
              <CircleHelp />
            </button>
            <i />
            <button
              className="en-avatar"
              aria-label="Manage projects"
              onClick={() => open("projects")}
            >
              {project.name
                .split(/\s+/)
                .map((s) => s[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </button>
          </div>
        </header>
        <main id="main" className="en-content" tabIndex={-1}>
          {warning && (
            <div role="alert">
              {warning}{" "}
              <button
                className="en-link"
                onClick={() =>
                  download("local-backup.json", JSON.stringify(store))
                }
              >
                Download local backup
              </button>
            </div>
          )}
          <div className="en-row en-head">
            <h1>
              {view === "overview" ? "Engineering overview" : views[view]}
            </h1>
            {dated && (
              <div className="en-flex">
                <button
                  className="en-btn"
                  onClick={() => open("dates")}
                  title={dateKey(a.start) + " – " + dateKey(a.end)}
                >
                  <CalendarDays />
                  {store.end
                    ? store.days + "d to " + store.end
                    : "Last " + store.days + " days"}
                  <ChevronDown />
                </button>
                {view === "overview" ? (
                  <button
                    className="en-btn"
                    onClick={() =>
                      download("engineering-review.md", report(ctx))
                    }
                  >
                    <Download />
                    Export report
                  </button>
                ) : view === "deployments" ? (
                  <button className="en-btn" onClick={ctx.upload}>
                    <Upload />
                    Import CSV
                  </button>
                ) : null}
              </div>
            )}
          </div>
          {view === "overview" && (
            <section className="en-quick" aria-label="Project shortcuts">
              <Link href="/engineering/studio">
                <PanelsTopLeft />
                Build a client project
              </Link>
              <Link href="/engineering/playbooks">
                <BookOpen />
                Review a decision
              </Link>
              <Link href="/knowledge">
                <Blocks />
                Explore {
                  catalog.filter((c) => c.group === "Component").length
                }{" "}
                components
              </Link>
              <button onClick={ctx.upload}>
                <Upload />
                Import CSV
              </button>
            </section>
          )}
          {view === "overview" && (
            <Website key={"inline-" + project.id} ctx={ctx} compact />
          )}
          {!Page ? (
            <Website key={project.id} ctx={ctx} />
          ) : (
            (view !== "deployments" || ready) && (
              <Page key={project.id} {...ctx} />
            )
          )}
        </main>
      </div>
      {dialog === "nav" && (
        <Modal title="Digital Asset Library" close={close}>
          <nav aria-label="Navigation">{nav}</nav>
        </Modal>
      )}
      {dialog === "help" && (
        <Modal title="Using Digital Asset Library" close={close}>
          <p>
            Paste a public link for a single-page HTML review. The Website
            Analyzer keeps your five latest reviews per project.
          </p>
          <p>
            Orbit Platform contains fictional releases. Open the project
            selector to create a blank project, then import CSV or log
            deployments. Periods end on the latest recorded date by default.
            Select any metric for its calculation.
          </p>
          <p>
            <HardDrive /> Engineering data stays in this browser, separate from
            library accounts. Only submitted website URLs go to the analyzer.
            Export reports before clearing storage.
          </p>
          <Link className="en-link" href="/library">
            Explore the component library <ArrowUpRight />
          </Link>
        </Modal>
      )}
      {dialog === "search" && (
        <Modal title="Search workspace" close={close}>
          <input
            type="search"
            value={query}
            placeholder="Find a tool or component…"
            aria-label="Search tools and components"
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results.length) {
                close();
                location.assign(results[0].href);
              }
            }}
          />
          {results.map((r) => (
            <Link
              onClick={close}
              className="en-row en-result"
              key={r.href}
              href={r.href}
            >
              <strong>{r.name}</strong>
              {r.group}
            </Link>
          ))}
          {!results.length && <p>No matching tools or components.</p>}
        </Modal>
      )}
      {dialog === "projects" && (
        <Modal title="Projects" close={close}>
          <p>
            Saved on this device only. Create a separate project for your own
            data.
          </p>
          {store.projects.map((p) => (
            <button
              className="en-row en-result"
              key={p.id}
              onClick={() => {
                save({ id: p.id, end: "" });
                close();
              }}
            >
              <strong>
                {p.name}
                {p.id === "example" ? " · Sample" : ""}
              </strong>
              {p.id === project.id ? (
                <Check />
              ) : (
                p.events.length + " deployments"
              )}
            </button>
          ))}
          <form
            className="en-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              if (!name) return;
              const id =
                crypto.randomUUID?.() ??
                Array.from(crypto.getRandomValues(new Uint32Array(4))).join(
                  "-",
                );
              save({
                id,
                end: "",
                projects: [
                  ...store.projects,
                  { id, name, events: [], notes: {} },
                ],
              });
              close();
            }}
          >
            <label>
              New project
              <input
                name="name"
                placeholder="Project name"
                required
                maxLength={50}
                pattern=".*\S.*"
              />
            </label>
            <button className="en-btn primary">
              <Plus />
              Create project
            </button>
          </form>
        </Modal>
      )}
      {dialog === "settings" && (
        <Modal title="Project settings" close={close}>
          <form
            className="en-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              if (name) {
                update({ name });
                close();
              }
            }}
          >
            <label>
              Project name
              <input
                name="name"
                defaultValue={project.name}
                required
                maxLength={50}
              />
            </label>
            <button className="en-btn primary">Save name</button>
          </form>
          <p>
            Storage is local to this browser. Deleting or resetting clears
            deployments, website reports and worksheet answers for this project.
          </p>
          <button
            className="en-link en-bad"
            onClick={() => {
              if (!confirm) return ask(true);
              if (project.id === "example") update({ ...example(), sites: [] });
              else
                save({
                  projects: store.projects.filter((p) => p.id !== project.id),
                  id: "example",
                  end: "",
                });
              close();
            }}
          >
            <Trash2 />
            {confirm
              ? "Confirm permanently"
              : project.id === "example"
                ? "Reset sample"
                : "Delete project"}
          </button>
        </Modal>
      )}
      {dialog === "dates" && (
        <Modal title="Reporting period" close={close}>
          <form
            className="en-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              save({
                days: Number(form.get("days")),
                end: String(form.get("end")),
              });
              close();
            }}
          >
            <label>
              Window
              <select name="days" defaultValue={store.days}>
                {[7, 14, 30, 90].map((n) => (
                  <option key={n} value={n}>
                    {n} days
                  </option>
                ))}
              </select>
            </label>
            <label>
              End date (UTC)
              <input
                type="date"
                name="end"
                defaultValue={store.end}
                min="1970-01-01"
                max="9999-12-31"
              />
            </label>
            <p>
              Leave blank to follow the latest deployment. Currently{" "}
              {dateKey(a.start)} through {dateKey(a.end)}, compared with the
              preceding {a.days} days.
            </p>
            <button className="en-btn primary">Apply dates</button>
          </form>
        </Modal>
      )}
      {(dialog === "log" || dialog === "upload") && (
        <Modal
          title={
            dialog === "upload"
              ? "Import CSV"
              : event
                ? "Deployment details"
                : "Log deployment"
          }
          close={close}
        >
          <Entry
            project={project}
            event={dialog === "log" ? event : undefined}
            upload={dialog === "upload"}
            save={(events) => {
              update({ events });
              close();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
