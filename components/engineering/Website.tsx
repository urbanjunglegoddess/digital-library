import { siteSchema } from "@/lib/engineering/storage";
import { LabReview } from "./LabReview";
import { compareReviews } from "@/lib/engineering/review";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import {
  Globe,
  ArrowRight,
  CircleCheck,
  TriangleAlert,
  Download,
  ScanLine,
} from "lucide-react";
import type { SiteReport } from "@/lib/engineering/audit";
import { download, type Context } from "./shared";
import { describeFailure } from "@/lib/feedback";
import { IDLE, StatusNote, type Status } from "@/components/feedback/StatusNote";

function escapeText(text: string) {
  return text.replace(/[\\`*_{}[\]()<>#!|]/g, "\\$&");
}
function siteText(site: SiteReport, comparison: string) {
  return [
    "# Website review",
    escapeText(site.url.split("?")[0]),
    comparison,
    ...(site.lab ?? []).map((r) =>
      [
        r.device,
        r.date,
        "LCP (ms) " + (r.lcp ?? "—"),
        "CLS " + (r.cls ?? "—"),
        "TBT (ms) " + (r.tbt ?? "—"),
      ].join(" · "),
    ),
    site.at,
    escapeText(site.title),
    site.bytes +
      " bytes of HTML · " +
      site.images +
      " images · " +
      site.scripts +
      " external scripts · " +
      site.links +
      " links",
    ...site.findings.map(
      (f) =>
        `## ${f.pass ? "Pass" : "Review"} · ${f.area} · ${f.label}\n${escapeText(f.evidence)}\n${f.fix}`,
    ),
    "Initial HTML only. Verify accessibility, layout and loading behavior in a browser.",
  ].join("\n\n");
}
export function Website({
  ctx,
  compact = false,
}: {
  ctx: Context;
  compact?: boolean;
}) {
  const { project, update } = ctx;
  const sites = project.sites ?? [];
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [url, set] = useState("");
  const [error, fail] = useState<Status>(IDLE);
  const [busy, working] = useState(false);
  const [index, select] = useState(compact ? -1 : 0);
  const [filter, choose] = useState("All checks");
  const site = sites[index];
  const previous =
    site && sites.slice(index + 1).find((s) => s.url === site.url);
  const delta = previous && compareReviews(site, previous);
  const comparison = delta
    ? "Compared with " +
      previous!.at +
      "\n" +
      Object.entries(delta)
        .map(([k, v]) => k + " · " + (v.join(", ") || "None"))
        .join("\n")
    : "";
  const issues = site?.findings.filter((f) => !f.pass).length;
  const kept = "Earlier reviews are unchanged";
  async function analyze() {
    fail(IDLE);
    working(true);
    pending.current = new AbortController();
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        signal: pending.current.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await response.json().catch(() => ({}));
      // Save only a complete review: a malformed answer is reported,
      // never stored half-filled next to the earlier reviews (#28).
      const review = response.ok ? siteSchema.safeParse(data) : null;
      if (!response.ok)
        fail({
          state: "error",
          failure: describeFailure({
            action: "analysis",
            kept,
            status: response.status,
            detail: data.error,
            fix: "Check the URL",
          }),
        });
      else if (!review?.success)
        fail({
          state: "error",
          failure: {
            kind: "server",
            recovery: "retry",
            message: `The analysis came back incomplete, so nothing was saved. ${kept}. Retry.`,
          },
        });
      else {
        update({ sites: [review.data, ...sites].slice(0, 5) });
        select(0);
        choose("All checks");
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      fail({
        state: "error",
        failure: describeFailure({ action: "analysis", kept, online: navigator.onLine }),
      });
    } finally {
      working(false);
    }
  }
  return (
    <>
      <form
        className="en-url"
        onSubmit={(e) => {
          e.preventDefault();
          analyze();
        }}
      >
        <Globe />
        <input
          value={url}
          onChange={(e) => set(e.target.value)}
          required
          maxLength={2048}
          disabled={busy}
          aria-label="Public website URL"
          placeholder="Paste a website URL to analyze…"
          type="text"
          inputMode="url"
          autoComplete="url"
        />
        <button className="en-btn primary" disabled={busy}>
          <ScanLine />
          {busy ? "Analyzing…" : "Analyze website"}
        </button>
      </form>
      <StatusNote status={busy ? { state: "busy", text: "Analyzing…" } : error} onRetry={analyze} />
      {!compact && (
        <>
          <p>
            Checks the initial HTML of one public page. No scripts run. The
            latest five reports are saved in this browser for this project.
            Avoid sensitive links.
          </p>
          {!!sites.length && (
            <label>
              Recent analyses
              <select
                value={index}
                onChange={(e) => {
                  select(+e.target.value);
                  choose("All checks");
                }}
              >
                {sites.map((s, i) => (
                  <option value={i} key={s.at}>
                    {s.url} · {new Date(s.at).toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!site && (
            <div className="en-split">
              {[
                [
                  "Accessibility",
                  "Names, labels, language and image alternatives",
                ],
                [
                  "Search & mobile",
                  "Page title, description, canonical URL, H1 and viewport",
                ],
                [
                  "Performance",
                  "HTML weight, image dimensions and blocking scripts",
                ],
                [
                  "Component inventory",
                  "Jump from detected elements to reusable library specs",
                ],
              ].map(([title, text]) => (
                <section key={title} className="en-card en-stack">
                  <h2>{title}</h2>
                  <p>{text}</p>
                </section>
              ))}
            </div>
          )}
        </>
      )}
      {site && (
        <section className="en-card en-stack">
          <div className="en-row en-wrap">
            <h2>{site.title || site.url}</h2>
            <div className="en-flex">
              <button
                className="en-btn"
                onClick={() =>
                  download("website-review.md", siteText(site, comparison))
                }
              >
                <Download />
                Report
              </button>
              {compact ? (
                <button className="en-link" onClick={() => select(-1)}>
                  Dismiss
                </button>
              ) : (
                <button
                  className="en-link"
                  onClick={() => {
                    update({ sites: sites.filter((_, i) => i !== index) });
                    select(0);
                  }}
                >
                  Remove report
                </button>
              )}
            </div>
          </div>
          <p>
            {site.url} · {new Date(site.at).toLocaleString()}
          </p>
          {comparison && <pre tabIndex={0}>{comparison}</pre>}
          <LabReview
            key={site.at}
            site={site}
            save={(updated) =>
              update({
                sites: sites.map((s) => (s.at === updated.at ? updated : s)),
              })
            }
          />
          <div className="en-cards">
            {[
              [(site.bytes / 1000).toFixed(1) + " kB", "HTML"],
              [site.images, "Images"],
              [site.scripts, "External scripts"],
              [site.links, "Links"],
            ].map(([v, k]) => (
              <div key={k}>
                <strong className="en-number">{v}</strong>
                <p>{k}</p>
              </div>
            ))}
          </div>
          <div className="en-row en-wrap">
            <h2>
              {issues} of {site.findings.length} checks need review
            </h2>
            <select
              aria-label="Filter checks"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              {[
                "All checks",
                "Needs review",
                ...new Set(site.findings.map((f) => f.area)),
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {site.findings
            .filter(
              (f) =>
                filter === "All checks" ||
                filter === f.area ||
                (filter === "Needs review" && !f.pass),
            )
            .sort((a, b) => Number(a.pass) - Number(b.pass))
            .map((f) => (
              <div className="en-finding" key={f.label}>
                {f.pass ? (
                  <CircleCheck aria-label="Pass" className="en-good" />
                ) : (
                  <TriangleAlert className="en-warn" aria-label="Review" />
                )}
                <div>
                  <strong>{f.label}</strong> · {f.area}
                  <p>{f.evidence}</p>
                  {f.fix && <div>{f.fix}</div>}
                  {!f.pass &&
                    (project.work?.some(
                      (t) =>
                        t.requirement === f.label &&
                        t.decision === "Review " + site.at,
                    ) ? (
                      <Link href="/engineering/work" className="en-link">
                        View requirement →
                      </Link>
                    ) : (
                      <button
                        className="en-link"
                        onClick={() =>
                          update({
                            work: [
                              ...(project.work ?? []),
                              {
                                id: crypto.randomUUID(),
                                requirement: f.label.slice(0, 140),
                                decision: "Review " + site.at,
                                skill:
                                  f.area === "Accessibility"
                                    ? "Accessibility"
                                    : "Frontend",
                                evidence: "",
                                due: "",
                                release: "",
                                status: "Open",
                                acceptance: (
                                  f.fix ||
                                  "Review this finding and verify the correction."
                                ).slice(0, 1000),
                              },
                            ],
                          })
                        }
                      >
                        Track this fix
                      </button>
                    ))}
                  {!f.pass && f.area === "Accessibility" && (
                    <a
                      className="en-link"
                      href="https://www.w3.org/WAI/WCAG22/quickref/"
                    >
                      WCAG reference ↗
                    </a>
                  )}
                </div>
              </div>
            ))}
          {!!site.components.length && (
            <>
              <h2>Matching component specs</h2>
              <Link className="en-link" href="/engineering/studio">
                Use review patterns in a project brief →
              </Link>
              <div className="en-flex en-wrap">
                {site.components.map((slug) => (
                  <Link
                    key={slug}
                    className="en-btn"
                    href={"/knowledge/" + slug}
                  >
                    {slug}
                    <ArrowRight />
                  </Link>
                ))}
              </div>
            </>
          )}
          <p>
            These checks cover the initial HTML. Verify JavaScript content,
            keyboard navigation, color contrast and Core Web Vitals in a
            browser.
          </p>
        </section>
      )}
    </>
  );
}
