import { useState } from "react";
import { parseEvent, parseCSV, template } from "@/lib/engineering/import";
import {
  type Deployment,
  type Project,
  dateKey,
} from "@/lib/engineering/metrics";
import { download } from "./shared";

export function Entry({
  project,
  save,
  upload,
  event,
}: {
  project: Project;
  save: (events: Deployment[]) => void;
  upload: boolean;
  event?: Deployment;
}) {
  const [text, set] = useState("");
  const [error, fail] = useState("");
  const [rows, preview] = useState<Deployment[]>([]);
  const [failed, toggle] = useState(event?.recovery != null);
  const [confirm, ask] = useState(false);
  function edit(value: string) {
    set(value);
    preview([]);
    fail("");
  }
  return (
    <form
      className="en-stack"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          if (upload) {
            if (!rows.length) preview(parseCSV(text, project.events));
            else save([...project.events, ...rows]);
          } else {
            const data = new FormData(e.currentTarget);
            const row = parseEvent(
              ["id", "time", "service", "change", "lead", "recovery"].map(
                (k) => String(data.get(k) ?? "") + (k === "time" ? "Z" : ""),
              ),
            );
            const remaining = project.events.filter((x) => x.id !== event?.id);
            if (remaining.some((x) => x.id === row.id))
              throw Error("That deployment ID already exists.");
            save([row, ...remaining]);
          }
          fail("");
        } catch (err) {
          fail((err as Error).message);
        }
      }}
    >
      {upload ? (
        <>
          <p>
            Append production deployments to {project.name}. Use unique IDs, UTC
            timestamps and minutes from commit to production. Leave recovery
            empty for successes.
          </p>
          <button
            type="button"
            className="en-link"
            onClick={() => download("deployments.csv", template)}
          >
            Download example CSV
          </button>
          <input
            aria-label="CSV file"
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              edit("");
              if (file.size > 2000000) return fail("File exceeds 2 MB.");
              try {
                edit(await file.text());
              } catch {
                fail("Unable to read file. Try pasting CSV.");
              }
            }}
          />
          <label>
            Or paste CSV
            <textarea
              rows={6}
              value={text}
              placeholder={template}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          {!!rows.length && (
            <p>
              {rows.length} records · {new Set(rows.map((r) => r.service)).size}{" "}
              services · {rows.filter((r) => r.recovery !== null).length}{" "}
              failures
            </p>
          )}
        </>
      ) : (
        <>
          <div className="en-split">
            <label>
              Deployment ID
              <input
                name="id"
                defaultValue={event?.id}
                required
                placeholder="Commit or release ID"
                maxLength={80}
              />
            </label>
            <label>
              Service
              <input
                name="service"
                list="services"
                defaultValue={event?.service}
                maxLength={80}
                required
              />
              <datalist id="services">
                {[...new Set(project.events.map((x) => x.service))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </datalist>
            </label>
          </div>
          <label>
            Change
            <input
              name="change"
              defaultValue={event?.change}
              maxLength={240}
              required
            />
          </label>
          <label>
            Deployed at (UTC)
            <input
              type="datetime-local"
              name="time"
              step="any"
              defaultValue={
                event?.time.slice(0, -1) ??
                new Date().toISOString().slice(0, 16)
              }
              min={dateKey(0) + "T00:00"}
              required
            />
          </label>
          <label>
            Commit to production (minutes)
            <input
              name="lead"
              type="number"
              min="0"
              step="any"
              defaultValue={event?.lead}
              required
            />
          </label>
          <label className="en-flex">
            <input
              type="checkbox"
              checked={failed}
              onChange={() => toggle(!failed)}
            />
            Required intervention
          </label>
          {failed && (
            <label>
              Recovery time (minutes)
              <input
                name="recovery"
                type="number"
                min="0"
                step="any"
                defaultValue={event?.recovery ?? ""}
                required
              />
            </label>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="en-row">
        {event && (
          <button
            className="en-link en-bad"
            type="button"
            onClick={() =>
              confirm
                ? save(project.events.filter((e) => e.id !== event.id))
                : ask(true)
            }
          >
            {confirm ? "Confirm delete" : "Delete"}
          </button>
        )}
        <button className="en-btn primary">
          {upload
            ? rows.length
              ? "Import deployments"
              : "Validate CSV"
            : "Save deployment"}
        </button>
      </div>
    </form>
  );
}
