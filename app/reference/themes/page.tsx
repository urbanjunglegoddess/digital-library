import "server-only";
import type { Metadata } from "next";
import Link from "next/link";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ALL_STYLES, STYLE_NAMES } from "@/lib/styles";
import { auditTheme, parseSkinTokens } from "@/lib/theme-audit";
import "@/styles/themes.css";

export const metadata: Metadata = {
  title: "Theme matrix",
  description:
    "Every visual style in the library, rendered in default, hover, focus and disabled states, with measured WCAG contrast for each text pair and labelled limits.",
  alternates: { canonical: "/reference/themes" },
};

const CORE = new Set(ALL_STYLES.slice(0, 11));

/**
 * Theme matrix — /reference/themes (roadmap #33)
 *
 * Built from styles/tokens.css at build time, so what you see is what the
 * tokens produce. Each skin shows its surface, text, a button in four states,
 * a field and a card, and the contrast of each text pair. Shortfalls are
 * labelled, not hidden; the pickers mark the same skins "low contrast".
 */
export default function ThemeMatrixPage() {
  const tokens = parseSkinTokens(readFileSync(path.join(process.cwd(), "styles/tokens.css"), "utf8"));
  const audits = ALL_STYLES.map((k) => auditTheme(k, tokens[k]));
  const limited = audits.filter((a) => a.limits.length).length;

  return (
    <main className="page">
      <div className="page__intro">
        <p className="eyebrow">
          <Link href="/reference">Reference</Link>
        </p>
        <h1 className="page__title">Theme matrix</h1>
        <p className="page__lede">
          {ALL_STYLES.length} skins, each with its button in four states, a
          field and a card. Ratios are WCAG 2.2 contrast measured from the
          tokens; gradients count their weakest stop. {limited} skins fall short
          on at least one pair and are labelled <strong>low contrast</strong>{" "}
          wherever you pick a style.
        </p>
      </div>

      <ul className="tm-grid" aria-label="Visual styles">
        {audits.map((a) => (
          <li key={a.key} className="tm-card" id={"theme-" + a.key}>
            <div className="tm-head">
              <h2>{STYLE_NAMES[a.key] ?? a.key}</h2>
              <span className="tm-tag">{CORE.has(a.key as (typeof ALL_STYLES)[number]) ? "Core" : "Extended"}</span>
              {a.limits.length > 0 && <span className="tm-tag tm-tag--warn">Low contrast</span>}
              {a.missing.length > 0 && <span className="tm-tag tm-tag--warn">Missing tokens</span>}
            </div>
            <div className="tm-stage" data-style={a.key}>
              <p className="tm-body">Body text on the page surface.</p>
              <p className="tm-dim">Secondary text.</p>
              <div className="tm-states">
                <button type="button" className="tm-btn" tabIndex={-1}>Default</button>
                <button type="button" className="tm-btn is-hover" tabIndex={-1}>Hover</button>
                <button type="button" className="tm-btn is-focus" tabIndex={-1}>Focus</button>
                <button type="button" className="tm-btn" disabled>Disabled</button>
              </div>
              <label className="tm-field">
                <span className="tm-sr">Sample field for {STYLE_NAMES[a.key]}</span>
                <input readOnly tabIndex={-1} value="Field text" />
              </label>
              <div className="tm-panel">Text on a card.</div>
            </div>
            <table className="tm-table">
              <caption className="tm-sr">Contrast for {STYLE_NAMES[a.key]}</caption>
              <thead>
                <tr>
                  <th scope="col">Pair</th>
                  <th scope="col">Ratio</th>
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {a.pairs.map((p) => (
                  <tr key={p.key} data-pair={p.key}>
                    <th scope="row">{p.label}</th>
                    <td>{p.ratio === null ? "unreadable" : p.ratio + ":1"}</td>
                    <td className={p.pass ? "tm-pass" : "tm-fail"}>
                      {p.pass ? "Pass" : "Below " + p.min + ":1"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </li>
        ))}
      </ul>
    </main>
  );
}
