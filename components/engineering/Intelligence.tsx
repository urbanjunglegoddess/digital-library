import { useState } from "react";
import { impact, readEvidence } from "@/lib/engineering/evidence";
import type { Context } from "./shared";
import Link from "next/link";

export function Intelligence({ project, update }: Context) {
  const [selection, choose] = useState("");
  const [repo, edit] = useState(project.notes.github?.[0] ?? "");
  const [message, set] = useState("");
  const [loading, busy] = useState(false);
  const text = project.notes.dependencies?.[0] ?? "";
  const graph = impact(text, selection);
  const [source, ...entries] = project.notes.github ?? [];
  return (
    <div className="en-stack">
      <div className="en-split">
        <section className="en-card en-stack">
          <h2>System map</h2>
          <p>
            List one relationship per line. The service on the left calls the
            dependency on the right. Add its owner after a vertical bar.
          </p>
          <label>
            Dependencies
            <textarea
              rows={8}
              maxLength={8000}
              placeholder={
                "Storefront -> Orders | Web team\nOrders -> Database | Platform\nSupport"
              }
              value={text}
              disabled={loading}
              onChange={(e) =>
                update({
                  notes: { ...project.notes, dependencies: [e.target.value] },
                })
              }
            />
          </label>
          <button
            className="en-link"
            disabled={!!text || loading}
            onClick={() =>
              update({
                notes: {
                  ...project.notes,
                  dependencies: [
                    "Storefront -> Orders | Web team\nOrders -> Database | Platform\nSupport",
                  ],
                },
              })
            }
          >
            Try an example
          </button>
        </section>
        <section className="en-card en-stack">
          <h2>Change impact</h2>
          {!graph.nodes.length ? (
            <p>Add a service to see what depends on it.</p>
          ) : (
            <>
              <label>
                Changing service
                <select
                  value={graph.selected}
                  onChange={(e) => choose(e.target.value)}
                >
                  {graph.nodes.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <p>Owner · {graph.owner || "Unassigned"}</p>
              {graph.cycle && (
                <strong>Dependency cycle through {graph.selected}</strong>
              )}
              {[graph.direct, graph.indirect].map((list, i) => (
                <div key={i} className="en-stack">
                  <strong>{i ? "Indirect" : "Direct"} dependents</strong>
                  {list.length ? (
                    list.map((n) => (
                      <button
                        className="en-btn"
                        key={n}
                        onClick={() => choose(n)}
                      >
                        {n}
                      </button>
                    ))
                  ) : (
                    <p>None recorded</p>
                  )}
                </div>
              ))}
            </>
          )}
          <Link
            className="en-link"
            href="/engineering/playbooks?book=Root%20cause%20investigation"
          >
            Investigate a failure →
          </Link>
        </section>
      </div>
      <section className="en-card en-stack">
        <h2>GitHub evidence</h2>
        <p>
          Read up to 90 releases and 90 workflow runs directly from a public
          repository. Refresh replaces the previous import. Lead time,
          deployment status and recovery remain unknown. No credentials are
          sent.
        </p>
        <form
          className="en-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            busy(true);
            set("");
            try {
              const result = await readEvidence(repo.trim());
              update({
                notes: { ...project.notes, github: [repo.trim(), ...result] },
              });
              set(result.length + " records imported.");
            } catch (error) {
              set(
                error instanceof Error
                  ? error.message
                  : "Could not connect to GitHub.",
              );
            } finally {
              busy(false);
            }
          }}
        >
          <label>
            Public repository
            <input
              required
              disabled={loading}
              placeholder="owner/repository"
              value={repo}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <button className="en-btn primary" disabled={loading}>
            {loading ? "Reading GitHub…" : "Import from GitHub"}
          </button>
        </form>
        <p role="status">{message}</p>
        {source && (
          <>
            <div className="en-row">
              <h3>{source}</h3>
              <button
                className="en-link"
                disabled={loading}
                onClick={() => {
                  update({ notes: { ...project.notes, github: [] } });
                  edit("");
                  set("");
                }}
              >
                Clear import
              </button>
            </div>
            {entries.map((raw, i) => {
              try {
                const [url, kind, title, state] = JSON.parse(raw);
                if (
                  typeof url === "string" &&
                  url.startsWith("https://github.com/") &&
                  [kind, title, state].every((s) => typeof s === "string")
                )
                  return (
                    <a
                      key={i}
                      className="en-row en-wrap"
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <span>
                        {kind} · {title}
                      </span>
                      <strong>{state}</strong>
                    </a>
                  );
              } catch {}
              return null;
            })}
          </>
        )}
      </section>
    </div>
  );
}
