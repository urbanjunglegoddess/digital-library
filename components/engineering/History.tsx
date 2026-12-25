import { useState } from "react";
import Link from "next/link";
import type { Project } from "@/lib/engineering/metrics";
import { northstarProject } from "@/lib/studio/northstar";
import { projectSchema } from "@/lib/engineering/storage";
import { download, type Context } from "./shared";
type Revision = {
  project_id: string;
  version: number;
  created_at: string;
  name: string;
};
const areas = {
  name: "Project name",
  studio: "Studio preset",
  events: "Deployments",
  notes: "Notes and evidence",
  work: "Requirements",
  sites: "Website reviews",
} as const;

async function api(path = "", method = "GET", data?: Project) {
  const res = await fetch("/api/projects" + path, {
    method,
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  const value = await res.json();
  if (!res.ok) throw Error(value.error || "Could not load revisions.");
  return value;
}
export function History({ project, update, restore }: Context) {
  const [rows, list] = useState<Revision[]>([]);
  const [preview, view] = useState<Project>();
  const [compare, select] = useState<Project>();
  const [message, set] = useState("");
  const [busy, lock] = useState(false);
  async function run(action: () => Promise<void>) {
    lock(true);
    set("");
    try {
      await action();
    } catch (e) {
      set(
        e instanceof Error
          ? e.message
          : "Connection failed. Keep a local backup.",
      );
      list([]);
      view(undefined);
      select(undefined);
    } finally {
      lock(false);
    }
  }
  const baseline = compare ?? project;
  return (
    <div className="en-stack">
      <section className="en-card en-stack">
        <h2>Northstar Studio demo</h2>
        <p>
          Explore a fictional client intake site, six requirements and a draft
          case study. Opening a local copy keeps your current project intact.
        </p>
        <div className="en-flex en-wrap">
          <button
            className="en-btn primary"
            disabled={busy}
            onClick={() => restore(northstarProject(), true)}
          >
            Open Northstar demo
          </button>
          <a className="en-btn" href="/api/projects/demo">
            Download demo ZIP · Sign-in required
          </a>
        </div>
        <p>
          From a repository checkout, run <code>npm run build:demo</code> to
          create the same sample ZIP locally.
        </p>
        {project.synthetic && (
          <Link className="en-link" href="/engineering/work">
            Review the sample requirements →
          </Link>
        )}
      </section>
      <section className="en-card en-stack">
        <h2>Local project</h2>
        <p>
          Browser storage is shared with anyone using this browser profile,
          including after sign-out. Keep backups private. Remove your local
          project in Project settings before leaving a shared computer.
        </p>
        <div className="en-flex en-wrap">
          <button
            className="en-btn"
            onClick={() =>
              download("project-backup.json", JSON.stringify(project, null, 2))
            }
          >
            Download local backup
          </button>
          <label>
            Open backup as a copy
            <input
              type="file"
              accept=".json"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                void run(async () => {
                  if (file.size > 5000000) throw Error("Backup exceeds 5 MB.");
                  const p = projectSchema.safeParse(
                    JSON.parse(await file.text()),
                  );
                  if (!p.success)
                    throw Error("Choose a valid single-project backup.");
                  restore(p.data, true);
                });
              }}
            />
          </label>
        </div>
      </section>
      <section className="en-card en-stack">
        <h2>Private history</h2>
        <p>
          Saving sends this project’s notes, website reports, Studio preset,
          requirements and deployment records to your account. Remove
          confidential details first. Saving and loading are manual. The sample
          stays local.
        </p>
        <div className="en-flex en-wrap">
          <button
            className="en-btn primary"
            disabled={busy || project.id === "example" || project.synthetic}
            onClick={() =>
              run(async () => {
                const { version } = await api("", "POST", project);
                update({ revision: version });
                set("Saved revision " + version + ".");
                list(await api());
              })
            }
          >
            Save private revision
          </button>
          <button
            className="en-btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const data = await api();
                list(data);
                view(undefined);
                select(undefined);
                set(
                  data.length
                    ? "Showing the latest " + data.length + " revisions."
                    : "No saved revisions.",
                );
              })
            }
          >
            Load private history
          </button>
          <Link className="en-link" href="/login?next=/engineering/history">
            Sign in
          </Link>
        </div>
        <p role="status">{busy ? "Working…" : message}</p>
        {preview && (
          <section className="en-stack">
            <h3>
              {preview.name} · v{preview.revision}
            </h3>
            <p>
              Changes compared with {baseline.name}{" "}
              {compare ? "v" + compare.revision : "on this device"}
            </p>
            {Object.entries(areas).map(([key, label]) => {
              const k = key as keyof typeof areas;
              if (JSON.stringify(preview[k]) === JSON.stringify(baseline[k]))
                return null;
              return (
                <details key={key}>
                  <summary>{label} changed</summary>
                  <pre tabIndex={0}>
                    {JSON.stringify(
                      { before: baseline[k], after: preview[k] },
                      null,
                      2,
                    )}
                  </pre>
                </details>
              );
            })}
            <div className="en-flex en-wrap">
              <button
                className="en-btn"
                onClick={() => select(compare ? undefined : preview)}
              >
                {compare
                  ? "Compare with local"
                  : "Compare another revision with this one"}
              </button>
              <button
                className="en-btn primary"
                onClick={() => {
                  if (
                    window.confirm(
                      "Save this revision to this browser? Existing local work will be preserved.",
                    )
                  ) {
                    restore(preview, false);
                    view(undefined);
                    select(undefined);
                    set("Opened the saved project.");
                  }
                }}
              >
                Open on this device
              </button>
              <button
                className="en-link"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Delete ALL private revisions of " +
                        preview.name +
                        "? This cannot be undone. Local copies will remain.",
                    )
                  )
                    void run(async () => {
                      await api(
                        "?id=" + encodeURIComponent(preview.id),
                        "DELETE",
                      );
                      if (preview.id === project.id) update({ revision: 0 });
                      view(undefined);
                      select(undefined);
                      list(await api());
                      set("Private revisions deleted.");
                    });
                }}
              >
                Delete cloud history
              </button>
            </div>
          </section>
        )}
        {rows.map((r) => (
          <button
            key={r.project_id + ":" + r.version}
            className="en-btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                view(
                  projectSchema.parse(
                    await api(
                      "?id=" +
                        encodeURIComponent(r.project_id) +
                        "&version=" +
                        r.version,
                    ),
                  ),
                );
              })
            }
          >
            {r.name} · v{r.version} · {new Date(r.created_at).toLocaleString()}
          </button>
        ))}
      </section>
    </div>
  );
}
