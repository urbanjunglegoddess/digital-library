import Link from "next/link";
import { useState } from "react";
import { ArrowUp, Download, ArrowDown, FileCode2 } from "lucide-react";
import { PageEditor } from "./Pages";
import { Information } from "@/starters/intake/app/Information";
import Intake from "@/starters/intake/app/Intake";
import initial from "@/starters/intake/app/brief.json";
import { configSchema, suggest } from "@/lib/studio/brief";
import { type Context, download } from "./shared";

export function Studio({ project, update }: Context) {
  const [active, show] = useState(-1);
  const [busy, set] = useState(false);
  const [message, notify] = useState("");
  const [review, choose] = useState(-1);
  const draft = project.studio ?? {
    purpose: "Collect project goals, budget and launch date for new clients.",
    config: { ...initial, brand: project.name },
  };
  const { config, purpose } = draft;
  function patch(changes: Partial<typeof config>) {
    update({ studio: { ...draft, config: { ...config, ...changes } } });
  }
  const matches =
    purpose.trim().length >= 8
      ? suggest({ purpose, components: project.sites?.[review]?.components })
      : null;
  const valid = configSchema.safeParse(config).success;
  async function build() {
    set(true);
    notify("");
    try {
      const res = await fetch("/api/projects/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (res.status === 401) {
        notify("Sign in");
        return;
      }
      if (!res.ok) throw Error();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = "client-intake.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      notify(
        "Downloaded the Next.js project. Extract it and run bash setup.sh.",
      );
    } catch {
      notify(
        "Export unavailable. Your settings are still here. Retry when connected.",
      );
    } finally {
      set(false);
    }
  }
  return (
    <>
      <section className="en-card en-stack">
        <div className="en-row en-wrap">
          <h2>Project brief</h2>
          <span className="en-good">Saved on this device</span>
        </div>
        <label>
          What should visitors be able to do?
          <textarea
            rows={2}
            value={purpose}
            maxLength={3000}
            onChange={(e) =>
              update({ studio: { ...draft, purpose: e.target.value } })
            }
          />
        </label>
        {!!project.sites?.length && (
          <label>
            Include patterns from
            <select value={review} onChange={(e) => choose(+e.target.value)}>
              <option value="-1">Brief only</option>
              {project.sites.map((s, i) => (
                <option key={s.at} value={i}>
                  {s.title || s.url}
                </option>
              ))}
            </select>
          </label>
        )}
        {matches ? (
          <>
            <div className="en-flex en-wrap">
              {matches.picks.map((p) => (
                <Link
                  key={p.slug}
                  className="en-btn"
                  title={p.reason}
                  href={"/knowledge/" + p.slug}
                >
                  {p.slug}
                </Link>
              ))}
            </div>
            {[...new Set(matches.picks.map((p) => p.reason))].map((r) => (
              <p key={r}>{r}</p>
            ))}
            {matches.starter === "intake" ? (
              <button
                className="en-link"
                onClick={() =>
                  patch({ budget: matches.budget, timeline: matches.timeline })
                }
              >
                Apply brief to optional fields →
              </button>
            ) : (
              <Link
                className="en-link"
                href={"/templates?template=" + matches.starter}
              >
                Open recommended {matches.starter} starter →
              </Link>
            )}
          </>
        ) : (
          <p>Enter at least eight characters for recommendations.</p>
        )}
      </section>
      <div className="en-panels reverse">
        <section className="en-card en-stack">
          <h2>Client intake · Next.js</h2>
          <label>
            Organization
            <input
              value={config.brand}
              maxLength={64}
              onChange={(e) => patch({ brand: e.target.value })}
            />
          </label>
          <label>
            Headline
            <input
              value={config.title}
              maxLength={100}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <label>
            Introduction
            <textarea
              rows={4}
              maxLength={600}
              value={config.intro}
              onChange={(e) => patch({ intro: e.target.value })}
            />
          </label>
          <label>
            Theme
            <select
              value={config.theme}
              onChange={(e) => patch({ theme: e.target.value })}
            >
              {["Forest", "Plum", "Ink"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="en-flex">
            <input
              type="checkbox"
              checked={config.budget}
              onChange={() => patch({ budget: !config.budget })}
            />
            Ask about budget
          </label>
          <label className="en-flex">
            <input
              type="checkbox"
              checked={config.timeline}
              onChange={() => patch({ timeline: !config.timeline })}
            />
            Ask for a date
          </label>
          <PageEditor
            pages={config.pages}
            show={show}
            onChange={(pages) => patch({ pages })}
          />
          {config.sections.map((s, i) => (
            <div key={s} className="en-row">
              {s}
              <div className="en-flex">
                {[-1, 1].map((d) => (
                  <button
                    key={d}
                    disabled={!config.sections[i + d]}
                    className="en-icon"
                    aria-label={"Move " + s + (d === 1 ? " down" : " up")}
                    onClick={() => {
                      const sections = [...config.sections];
                      sections.splice(i, 1);
                      sections.splice(i + d, 0, s);
                      patch({ sections });
                    }}
                  >
                    {d > 0 ? <ArrowDown /> : <ArrowUp />}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button
            className="en-btn"
            disabled={!valid}
            onClick={() =>
              download("brief.json", JSON.stringify(config, null, 2))
            }
          >
            <FileCode2 />
            Download settings
          </button>
          <button
            className="en-btn primary"
            disabled={busy || !valid}
            onClick={build}
          >
            <Download />
            {busy ? "Preparing…" : "Export Next.js project"}
          </button>
          {!valid && (
            <p role="alert">
              Complete the organization, headline and introduction.
            </p>
          )}
          <div role="status">
            {message === "Sign in" ? (
              <Link className="en-link" href="/login?next=/engineering/studio">
                Sign in to export the complete site →
              </Link>
            ) : (
              message
            )}
          </div>
          <p>
            Includes server validation, private file storage, automated tests
            and a deployment guide. Requires a persistent Node host.
          </p>
        </section>
        <section className="en-stack">
          <h2>Live preview</h2>
          <p>Try the form with sample details. The preview sends nothing.</p>
          {config.pages[active] ? (
            <>
              <button className="en-link" onClick={() => show(-1)}>
                Back to intake form
              </button>
              <Information config={config} active={active} onPage={show} />
            </>
          ) : (
            <Intake preview config={config} onPage={show} />
          )}
        </section>
      </div>
      <section className="en-card en-stack">
        <h2>Automation starters</h2>
        <p>
          Use Python or SQLite to summarize releases, run a Node project check
          with Bash, or document the handoff.
        </p>
        <div className="en-flex en-wrap">
          {["release-report.py", "releases.sql", "verify.sh", "release.md"].map(
            (file) => (
              <a
                download
                className="en-btn"
                href={"/starters/" + file}
                key={file}
              >
                {file}
              </a>
            ),
          )}
        </div>
      </section>
    </>
  );
}
