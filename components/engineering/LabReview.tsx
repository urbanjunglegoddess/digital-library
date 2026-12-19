import { useState } from "react";
import { readLab } from "@/lib/engineering/review";
import type { SiteReport } from "@/lib/engineering/audit";

export function LabReview({
  site,
  save,
}: {
  site: SiteReport;
  save: (s: SiteReport) => void;
}) {
  const [error, set] = useState("");
  return (
    <details>
      <summary className="en-link">
        Rendered page · Lighthouse measurements
      </summary>
      <div className="en-stack">
        <p>
          Run Lighthouse in Chrome DevTools on this URL, then export the JSON
          report. Import mobile and desktop files separately. Only the metrics
          and failed audit names stay in this project.
        </p>
        <input
          type="file"
          accept=".json"
          aria-label="Import Lighthouse report"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              if (file.size > 15000000) throw Error();
              const row = readLab(JSON.parse(await file.text()), site.url);
              save({
                ...site,
                lab: [
                  ...(site.lab ?? []).filter((r) => r.device !== row.device),
                  row,
                ],
              });
              set("");
            } catch {
              set("Use Lighthouse JSON under 15 MB from the exact same page.");
            }
          }}
        />
        {error && <p role="alert">{error}</p>}
        {site.lab?.map((r) => (
          <div key={r.device}>
            <strong>
              {r.device} · {r.date} · Performance{" "}
              {r.score === null
                ? "unavailable"
                : Math.round(r.score * 100) + "/100"}
            </strong>
            <p>
              LCP {r.lcp?.toFixed(0) ?? "—"} ms · CLS {r.cls?.toFixed(3) ?? "—"}{" "}
              · Total blocking time {r.tbt?.toFixed(0) ?? "—"} ms
            </p>
            {r.issues.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </div>
        ))}
        <p>
          Lab measurements come from that browser run. Field Core Web Vitals
          require real user observations.
        </p>
      </div>
    </details>
  );
}
