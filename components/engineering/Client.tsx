import { useState } from "react";
import {
  formats,
  type Format,
  clientText,
  competencies,
} from "@/lib/engineering/client";
import { download, type Context } from "./shared";
import Link from "next/link";
export function Client({ project, update }: Context) {
  const [format, choose] = useState<Format>("Proposal");
  const [include, select] = useState<string[]>([]);
  const [redact, hide] = useState("");
  const [approval, approve] = useState("");
  const fields = formats[format],
    key = "client " + format;
  const answers = fields.map((_, i) => project.notes[key]?.[i] ?? "");
  const text = clientText(project, format, answers, include, redact);
  const evidence = (project.work ?? []).filter(
    (t) => t.status === "Verified" || format === "Handoff",
  );
  const allowed =
    format !== "Case study" ||
    evidence.some((t) => include.includes(t.id) && t.evidence.trim());
  const toggle = (id: string, label: string) => (
    <label className="en-flex" key={id}>
      <input
        type="checkbox"
        checked={include.includes(id)}
        onChange={(e) =>
          select(
            e.target.checked
              ? [...include, id]
              : include.filter((k) => k !== id),
          )
        }
      />
      {label}
    </label>
  );
  return (
    <>
      <div className="en-flex en-wrap">
        {(Object.keys(formats) as Format[]).map((mode) => (
          <button
            className={"en-btn" + (format === mode ? " primary" : "")}
            aria-pressed={format === mode}
            key={mode}
            onClick={() => {
              choose(mode);
              select([]);
              approve("");
            }}
          >
            {mode}
          </button>
        ))}
      </div>
      <div className="en-split">
        <section className="en-stack en-card">
          <h2>{format} draft</h2>
          <p>
            Use an approved client alias. Drafts save with this project. Never
            enter passwords, tokens or confidential records.
          </p>
          {fields.map((label, i) => (
            <label key={label}>
              {label}
              <textarea
                rows={3}
                maxLength={3000}
                value={answers[i]}
                onChange={(e) =>
                  update({
                    notes: {
                      ...project.notes,
                      [key]: answers.map((v, j) =>
                        i === j ? e.target.value : v,
                      ),
                    },
                  })
                }
              />
            </label>
          ))}
          <h3>Include evidence</h3>
          {format === "Proposal" &&
            project.sites?.[0]?.findings.map(
              (f, i) =>
                !f.pass &&
                toggle("site:" + i, f.label + " · Latest website review"),
            )}
          {evidence.map((t) => toggle(t.id, t.requirement + " · " + t.status))}
          {!evidence.length && (
            <Link className="en-link" href="/engineering/work">
              Add a requirement and record evidence →
            </Link>
          )}
          <label>
            Hide exact names or phrases, one per line
            <textarea
              rows={3}
              value={redact}
              maxLength={1000}
              onChange={(e) => hide(e.target.value)}
            />
          </label>
        </section>
        <section className="en-stack en-card">
          <h2>Download preview</h2>
          <p>
            Web links and email addresses are masked automatically. Check names
            and other identifiers manually. Nothing is sent or published.
          </p>
          <pre tabIndex={0}>{text}</pre>
          {!allowed && (
            <p>Select verified evidence to support the case study.</p>
          )}
          <label className="en-flex">
            <input
              type="checkbox"
              checked={approval === text}
              onChange={(e) => approve(e.target.checked ? text : "")}
            />
            I reviewed this version for sensitive details and permission to
            share.
          </label>
          <button
            className="en-btn primary"
            disabled={!allowed || approval !== text}
            onClick={() =>
              download(format.toLowerCase().replace(" ", "-") + ".md", text)
            }
          >
            Download Markdown
          </button>
        </section>
      </div>
      <section className="en-stack en-card">
        <h2>Skills and evidence</h2>
        <p>
          Counts reflect distinct verification records per skill in this
          project. Sample projects and unfinished work are excluded.
          Verification is recorded by you.
        </p>
        {competencies(project).map(({ skill, proof }) => (
          <details key={skill}>
            <summary>
              {skill} · {proof.length || "Evidence needed"}
            </summary>
            {proof.map(([ref, label]) => (
              <p key={ref}>
                {label} · {ref}
              </p>
            ))}
            {!proof.length && (
              <Link className="en-link" href="/engineering/work">
                Document a test or deliverable →
              </Link>
            )}
          </details>
        ))}
      </section>
    </>
  );
}
