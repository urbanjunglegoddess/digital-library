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
  const [running, run] = useState("");
  function record(raw: unknown) {
    const row = readLab(raw, site.url);
    save({
      ...site,
      lab: [...(site.lab ?? []).filter((r) => r.device !== row.device), row],
    });
    set("");
  }
  async function measure(device: string) {
    run(device);
    set("");
    try {
      const url = new URL(
        "https://www.googleapis.com/pagespeedonline/v5/runPagespeed",
      );
      url.searchParams.set("url", site.url);
      url.searchParams.set("strategy", device);
      for (const name of ["performance", "accessibility", "seo"])
        url.searchParams.append("category", name);
      const result = await fetch(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(90000),
      });
      if (!result.ok) throw Error();
      record((await result.json()).lighthouseResult);
    } catch {
      set(
        "PageSpeed did not return a usable report for this exact URL. Check the address or import a Lighthouse file. Public requests can be rate limited.",
      );
    } finally {
      run("");
    }
  }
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
        <p>
          To run a remote browser test, choose a device below. This shares the
          full page address with Google PageSpeed Insights. Use only public
          pages you have permission to test.
        </p>
        <div className="en-flex en-wrap">
          {["mobile", "desktop"].map((device) => (
            <button
              className="en-btn"
              key={device}
              disabled={!!running}
              onClick={() => measure(device)}
            >
              {running === device
                ? "Measuring…"
                : "Send URL to Google · " + device}
            </button>
          ))}
        </div>
        <input
          disabled={!!running}
          type="file"
          accept=".json"
          aria-label="Import Lighthouse report"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              if (file.size > 15000000) throw Error();
              record(JSON.parse(await file.text()));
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
