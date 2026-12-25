import { useState } from "react";
import { diffLines } from "diff";
import { calculators } from "@/lib/engineering/calculators";
import { CopyButton } from "./shared";

export function Calculators() {
  const [index, set] = useState(0);
  const calc = calculators[index];
  const [inputs, edit] = useState<string[]>([]);
  const valid = calc.fields.every(([, defaultValue, min, max], i) => {
    const v = inputs[i] ?? defaultValue;
    return v !== "" && Number(v) >= min && Number(v) <= (max ?? 1e15);
  });
  return (
    <div className="en-panels reverse">
      <div className="en-stack">
        {calculators.map(({ title }, i) => (
          <button
            className={"en-btn" + (i === index ? " primary" : "")}
            onClick={() => {
              set(i);
              edit([]);
            }}
            key={title}
          >
            {title}
          </button>
        ))}
      </div>
      <section className="en-card en-stack">
        <h2>{calc.title}</h2>
        {calc.fields.map(([key, v, min, max], i) => (
          <label key={key}>
            {key}
            <input
              type="number"
              step="any"
              min={min}
              max={max ?? 1e15}
              value={inputs[i] ?? v}
              onChange={(e) => {
                const copy = [...inputs];
                copy[i] = e.target.value;
                edit(copy);
              }}
            />
          </label>
        ))}
        <strong className="en-number">
          {valid
            ? calc.result(
                ...calc.fields.map(([, v], i) => Number(inputs[i] ?? v)),
              )
            : "Check the input ranges"}
        </strong>
        <p>{calc.formula}</p>
        <button className="en-link" onClick={() => edit([])}>
          Reset example
        </button>
      </section>
    </div>
  );
}

function transform(a: string, b: string, mode: string) {
  if (!a && !b) return "";
  try {
    switch (mode) {
      case "Format JSON":
        return JSON.stringify(JSON.parse(a), null, 2);
      case "Minify JSON":
        return JSON.stringify(JSON.parse(a));
      case "URL encode":
        return encodeURIComponent(a);
      case "URL decode":
        return decodeURIComponent(a);
      default: {
        const changes = diffLines(a, b, { timeout: 200, maxEditLength: 2000 });
        if (!changes)
          throw Error("Too many differences. Try smaller snippets.");
        return changes
          .map((c) =>
            c.value
              .replace(/\n$/, "")
              .split("\n")
              .map((l) => (c.added ? "+ " : c.removed ? "- " : "  ") + l)
              .join("\n"),
          )
          .join("\n");
      }
    }
  } catch (error) {
    return "Error: " + (error as Error).message;
  }
}
export function DevTools() {
  const [a, left] = useState(""),
    [b, right] = useState(""),
    [mode, set] = useState("Format JSON");
  const result = transform(a, b, mode);
  return (
    <section className="en-card en-stack">
      <div className="en-row">
        <select
          aria-label="Operation"
          value={mode}
          onChange={(e) => set(e.target.value)}
        >
          {[
            "Format JSON",
            "Minify JSON",
            "Compare lines",
            "URL encode",
            "URL decode",
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button
          className="en-link"
          onClick={() => {
            left("");
            right("");
          }}
        >
          Clear
        </button>
      </div>
      <p>Runs locally. Inputs are discarded when you leave this tool.</p>
      <div className="en-split">
        <label>
          Input
          <textarea
            rows={10}
            maxLength={50000}
            spellCheck={false}
            value={a}
            onChange={(e) => left(e.target.value)}
          />
        </label>
        {mode === "Compare lines" && (
          <label>
            Changed text
            <textarea
              rows={10}
              spellCheck={false}
              maxLength={50000}
              value={b}
              onChange={(e) => right(e.target.value)}
            />
          </label>
        )}
      </div>
      <div className="en-row">
        <h2>Output</h2>
        <CopyButton value={result} />
      </div>
      <pre tabIndex={0}>{result}</pre>
    </section>
  );
}
