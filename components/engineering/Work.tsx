import { useState } from "react";
import {
  itemSchema,
  releaseChecks,
  skills,
  states,
  type Item,
} from "@/lib/engineering/work";
import { Modal, type Context } from "./shared";

export function Work({ project, update }: Context) {
  const work = project.work ?? [];
  const [editing, edit] = useState<Partial<Item>>();
  const [filter, show] = useState("");
  const [run, select] = useState("");
  const [error, set] = useState("");
  const releases = [...new Set(work.map((t) => t.release).filter(Boolean))];
  const visible = work.filter(
    (t) => (!filter || filter === t.status) && (!run || t.release === run),
  );
  return (
    <>
      <section className="en-card en-stack">
        <div className="en-row en-wrap">
          <h2>
            {work.filter((t) => t.status === "Verified").length} of{" "}
            {work.length} verified
          </h2>
          <button
            className="en-btn primary"
            onClick={() => {
              edit({});
              set("");
            }}
          >
            Add requirement
          </button>
        </div>
        <p>
          Connect a client requirement to a decision, acceptance test and proof.
          A release adds four fresh checks and preserves earlier runs.
        </p>
        <form
          className="en-flex en-wrap"
          onSubmit={(e) => {
            e.preventDefault();
            const name = String(
              new FormData(e.currentTarget).get("release"),
            ).trim();
            if (!name || releases.includes(name)) {
              set("Choose a unique release name.");
              return;
            }
            update({ work: [...work, ...releaseChecks(name)] });
            select(name);
            show("");
            set("");
            e.currentTarget.reset();
          }}
        >
          <label>
            Release name
            <input name="release" maxLength={80} placeholder="v1.0" required />
          </label>
          <button className="en-btn">Start release checks</button>
        </form>
        <div className="en-flex en-wrap">
          <label>
            Show
            <select value={filter} onChange={(e) => show(e.target.value)}>
              <option value="">All statuses</option>
              {states.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Release
            <select value={run} onChange={(e) => select(e.target.value)}>
              <option value="">All work</option>
              {releases.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        {error && !editing && <p role="alert">{error}</p>}
      </section>
      {!visible.length && (
        <p>No matching work. Add a requirement or start a release.</p>
      )}
      <div className="en-split">
        {visible.map((t) => (
          <article key={t.id} className="en-card en-stack">
            <div className="en-row">
              <strong>{t.release || t.skill}</strong>
              <span>{t.status}</span>
            </div>
            <h2>{t.requirement}</h2>
            <p>{t.acceptance}</p>
            {t.due && <p>Due {t.due}</p>}
            {t.decision && <p>Decision · {t.decision}</p>}
            {t.evidence && <p>Evidence · {t.evidence}</p>}
            <button
              className="en-link"
              onClick={() => {
                edit(t);
                set("");
              }}
            >
              Edit requirement
            </button>
          </article>
        ))}
      </div>
      {editing && (
        <Modal
          title={editing.id ? "Edit requirement" : "New requirement"}
          close={() => {
            edit(undefined);
            set("");
          }}
        >
          <form
            className="en-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              const result = itemSchema.safeParse({
                ...data,
                id: editing.id ?? crypto.randomUUID(),
                release: editing.release ?? run,
              });
              if (!result.success) {
                set(
                  "Complete the requirement, acceptance criteria and any verification evidence.",
                );
                return;
              }
              const t = result.data;
              update({
                work: editing.id
                  ? work.map((w) => (w.id === t.id ? t : w))
                  : [...work, t],
              });
              show("");
              edit(undefined);
              set("");
            }}
          >
            <label>
              Requirement
              <input
                name="requirement"
                required
                pattern=".*\S.*"
                maxLength={140}
                defaultValue={editing.requirement}
              />
            </label>
            <label>
              Acceptance criteria
              <textarea
                name="acceptance"
                required
                maxLength={1000}
                defaultValue={editing.acceptance}
              />
            </label>
            <label>
              Decision or reference
              <input
                name="decision"
                maxLength={500}
                defaultValue={editing.decision}
              />
            </label>
            <label>
              Test run or evidence
              <input
                name="evidence"
                maxLength={500}
                defaultValue={editing.evidence}
              />
            </label>
            <label>
              Skill
              <select name="skill" defaultValue={editing.skill}>
                {skills.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select name="status" defaultValue={editing.status}>
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Due date
              <input type="date" name="due" defaultValue={editing.due} />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="en-btn primary">Save requirement</button>
            {editing.id && (
              <button
                type="button"
                className="en-link"
                onClick={() => {
                  if (
                    window.confirm("Remove this requirement and its evidence?")
                  ) {
                    update({ work: work.filter((t) => t.id !== editing.id) });
                    select("");
                    edit(undefined);
                    set("");
                  }
                }}
              >
                Remove requirement
              </button>
            )}
          </form>
        </Modal>
      )}
    </>
  );
}
