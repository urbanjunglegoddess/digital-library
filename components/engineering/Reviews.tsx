import { useState, useEffect } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { playbooks } from "@/lib/engineering/playbooks";
import {
  dateKey,
  display,
  guidance,
  metrics,
  summarize,
} from "@/lib/engineering/metrics";
import { CopyButton, download, type Context } from "./shared";

export function Playbooks({ project, update }: Context) {
  const [selected, set] = useState(-1);
  useEffect(() => {
    const title = new URLSearchParams(location.search).get("book");
    if (title) set(playbooks.findIndex((b) => b.title === title));
  }, []);
  const book = playbooks[selected];
  if (!book)
    return (
      <div className="en-split">
        {playbooks.map(({ title, area, intro, fields }, i) => {
          const count =
            project.notes[title]?.filter((s) => s.trim()).length ?? 0;
          return (
            <button
              className="en-card en-stack"
              key={title}
              onClick={() => set(i)}
            >
              <div className="en-row">
                <span className="en-good">{area}</span>
                {count}/{fields.length} answered
              </div>
              <h2>{title}</h2>
              <p>{intro}</p>
              <progress max={fields.length} value={count} />
            </button>
          );
        })}
      </div>
    );
  const notes = project.notes[book.title] ?? book.fields.map(() => "");
  return (
    <section className="en-card en-stack">
      <button className="en-link" onClick={() => set(-1)}>
        <ArrowLeft /> All playbooks
      </button>
      <h2>{book.title}</h2>
      <p>{book.intro} Answers save locally and appear in Reports.</p>
      {book.fields.map(([name, help], i) => (
        <label key={name}>
          {name}
          <p>{help}</p>
          <textarea
            value={notes[i]}
            rows={3}
            maxLength={8000}
            onChange={(e) =>
              update({
                notes: {
                  ...project.notes,
                  [book.title]: notes.map((v, j) =>
                    i === j ? e.target.value : v,
                  ),
                },
              })
            }
          />
        </label>
      ))}
    </section>
  );
}

export function report({ a, project }: Context) {
  const lines = [
    "# Engineering review · " +
      project.name +
      (project.id === "example" ? " (sample project)" : ""),
    dateKey(a.start) +
      " to " +
      dateKey(a.end) +
      " UTC · " +
      a.current.length +
      " production deployments",
    "## Delivery metrics",
    "Current vs previous " +
      a.days +
      " days. Days without data count as zero deployments.",
    ...metrics.map(
      ([name, definition], i) =>
        "### " +
        name +
        "\n" +
        display(a.values[i], i) +
        " vs " +
        (a.previous.length ? display(a.baseline[i], i) : "—") +
        "\n" +
        definition,
    ),
    "## Next steps",
    ...guidance(a),
    "## Services",
    ...a.services.map(
      ([name, events]) =>
        name +
        " · " +
        events.length +
        " deployments · " +
        display(summarize(events, a.days)[2], 2) +
        " failed",
    ),
  ];
  for (const book of playbooks) {
    const entries = project.notes[book.title];
    if (entries?.some((v) => v.trim())) {
      lines.push("## " + book.title);
      entries.forEach((v, i) => {
        if (v.trim())
          lines.push(
            "### " + (book.fields[i]?.[0] ?? "Extra notes") + "\n" + v,
          );
      });
    }
  }
  return lines.join("\n\n");
}
export function Reports(ctx: Context) {
  const text = report(ctx);
  return (
    <section className="en-card en-stack">
      <div className="en-row en-wrap">
        <h2>Project review</h2>
        <div className="en-flex">
          <CopyButton value={text} />
          <button
            className="en-btn primary"
            onClick={() => download("engineering-review.md", text)}
          >
            <Download />
            Markdown
          </button>
        </div>
      </div>
      <p>
        Includes the selected delivery period and all saved playbook answers.
        Export website reports separately from Website Analyzer.
      </p>
      <pre tabIndex={0}>{text}</pre>
    </section>
  );
}
