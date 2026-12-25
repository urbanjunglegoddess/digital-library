import { isSample } from "@/lib/engineering/next-actions";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  GitCommitHorizontal,
  Plus,
  Upload,
} from "lucide-react";
import {
  dateKey,
  display,
  forecast,
  guidance,
  stamp,
  summarize,
  type Deployment,
  type Analysis,
} from "@/lib/engineering/metrics";
import { csv } from "@/lib/engineering/import";
import { type Context, download } from "./shared";
import { Activity, Cards } from "./Charts";

function Health({ a }: { a: Analysis }) {
  return (
    <section className="en-card en-health">
      <div className="en-row">
        <h2>Service health</h2>
        <Link className="en-link" href="/engineering/services">
          View all <ArrowRight />
        </Link>
      </div>
      <div className="en-services">
        {a.services.slice(0, 5).map(([name, events]) => {
          const success =
            events.filter((e) => e.recovery === null).length / events.length;
          return (
            <Link
              key={name}
              href={
                "/engineering/deployments?service=" + encodeURIComponent(name)
              }
              title={name + " · " + events.length + " deployments"}
            >
              <div className="en-row">
                <strong>{name}</strong>
                <span>{(100 * success).toFixed(1)}%</span>
              </div>
              <div className="en-bars" aria-hidden="true">
                {events
                  .slice(0, 36)
                  .reverse()
                  .map((e) => (
                    <i
                      key={e.id}
                      className={
                        e.recovery === null
                          ? ""
                          : e.recovery > 30
                            ? "failed"
                            : "slow"
                      }
                    />
                  ))}
              </div>
            </Link>
          );
        })}
      </div>
      <p className="en-caption">
        Success rate · Latest 36 releases ·{" "}
        <span className="en-warn">≤30m</span> /{" "}
        <span className="en-bad">&gt;30m</span> recovery
      </p>
    </section>
  );
}

function Table({
  rows,
  inspect,
}: {
  rows: Deployment[];
  inspect: Context["inspect"];
}) {
  return (
    <div className="en-scroll">
      <table>
        <thead>
          <tr>
            <th>Change</th>
            <th>Service</th>
            <th>Status</th>
            <th>Lead time</th>
            <th>Deployed (UTC)</th>
            <th aria-label="Edit" />
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} onClick={() => inspect(e)}>
              <td>
                <button className="en-change">
                  <GitCommitHorizontal />
                  <code>{e.id}</code>
                  <span>{e.change}</span>
                </button>
              </td>
              <td>{e.service}</td>
              <td>
                {e.recovery === null ? (
                  <span className="en-status en-good">
                    <CheckCircle2 />
                    Success
                  </span>
                ) : (
                  <span className="en-status en-bad">
                    <CircleAlert />
                    Failed
                  </span>
                )}
              </td>
              <td>{display(e.lead, 1)}</td>
              <td title={e.time}>{stamp(e.time, true)}</td>
              <td>
                <ArrowUpRight />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Empty({ upload, add }: { upload: () => void; add: () => void }) {
  return (
    <section className="en-card en-stack">
      <h2>No deployments in this window</h2>
      <p>
        Check the end date, import a CSV or log your first production change.
        Use a separate project for each team or product.
      </p>
      <div className="en-flex">
        <button className="en-btn primary" onClick={upload}>
          <Upload />
          Import CSV
        </button>
        <button className="en-btn" onClick={add}>
          <Plus />
          Log deployment
        </button>
      </div>
    </section>
  );
}

export function Overview(ctx: Context) {
  const { a, inspect, project } = ctx;
  const heading = (
    <h2 className="en-section">
      Delivery metrics
      {isSample(project) && <span className="en-sample">Sample data</span>}
    </h2>
  );
  if (!a.current.length)
    return (
      <>
        {heading}
        <Empty {...ctx} />
      </>
    );
  return (
    <>
      {heading}
      <Cards a={a} />
      <div className="en-panels">
        <Activity a={a} />
        <Health a={a} />
      </div>
      <section className="en-card en-table">
        <div className="en-row">
          <h2>Recent deployments</h2>
          <Link className="en-link" href="/engineering/deployments">
            View all <ArrowRight />
          </Link>
        </div>
        <Table rows={a.current.slice(0, 5)} inspect={inspect} />
      </section>
    </>
  );
}

export function Deployments(ctx: Context) {
  const { a, inspect, project, add } = ctx;
  const [query, set] = useState("");
  const [status, choose] = useState("");
  const [service, select] = useState(
    () => new URLSearchParams(location.search).get("service") ?? "",
  );
  const [all, toggle] = useState(false);
  const [limit, more] = useState(30);
  const rows = (
    all
      ? [...project.events].sort((x, y) => y.time.localeCompare(x.time))
      : a.current
  ).filter(
    (e) =>
      (!service || service === e.service) &&
      (!status || (status === "failed") === (e.recovery !== null)) &&
      [e.change, e.id, e.service]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const services = new Set(project.events.map((e) => e.service));
  if (service) services.add(service);
  return (
    <>
      <div className="en-row en-wrap">
        <div className="en-flex">
          <button className="en-btn primary" onClick={add}>
            <Plus />
            Log deployment
          </button>
        </div>
        <button
          className="en-link"
          disabled={!rows.length}
          onClick={() => download("deployments.csv", csv(rows))}
        >
          Export {rows.length} rows as CSV
        </button>
      </div>
      <section className="en-card en-table">
        <div className="en-flex en-wrap">
          <input
            type="search"
            aria-label="Search deployments"
            placeholder="Search deployments"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
          <select
            value={service}
            aria-label="Service"
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All services</option>
            {[...services].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            value={status}
            aria-label="Status"
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
          </select>
          <label className="en-flex">
            <input
              type="checkbox"
              checked={all}
              onChange={() => toggle(!all)}
            />
            All dates
          </label>
        </div>
        {rows.length ? (
          <Table rows={rows.slice(0, limit)} inspect={inspect} />
        ) : (
          <p>No matches. Try all dates or clear the filters.</p>
        )}
        {rows.length > limit && (
          <button className="en-link" onClick={() => more(limit + 30)}>
            Show more
          </button>
        )}
      </section>
    </>
  );
}
export function Services(ctx: Context) {
  const { a } = ctx;
  if (!a.current.length) return <Empty {...ctx} />;
  return (
    <>
      <p>
        Health measures deployment success across the selected period. It does
        not measure uptime. Select a service to inspect individual changes.
      </p>
      <div className="en-split">
        {a.services.map(([name, events]) => {
          const values = summarize(events, a.days);
          return (
            <Link
              key={name}
              href={
                "/engineering/deployments?service=" + encodeURIComponent(name)
              }
              className="en-card en-stack"
            >
              <div className="en-row">
                <h2>{name}</h2>
                <ArrowUpRight />
              </div>
              <strong className="en-good">
                {(100 - values[2]!).toFixed(1)}% success · {events.length}{" "}
                deployments
              </strong>
              <p>
                Median lead {display(values[1], 1)} · Median recovery{" "}
                {display(values[3], 3)}
              </p>
              <p>
                {events.filter((e) => e.recovery !== null).length} failures ·
                Last release {dateKey(Date.parse(events[0].time))}
              </p>
            </Link>
          );
        })}
      </div>
      <section className="en-card en-stack">
        <h2>Review queue</h2>
        {guidance(a).map((g) => (
          <p key={g}>{g}</p>
        ))}
        <Link className="en-link" href="/engineering/playbooks">
          Open playbooks <ArrowRight />
        </Link>
      </section>
    </>
  );
}

export function Forecast({ a }: { a: Analysis }) {
  const [weeks, set] = useState(2);
  const data = forecast(
    a.buckets.slice(-a.days).map((b) => b.length),
    weeks,
  );
  if (!data || !a.current.length)
    return (
      <p>
        Choose a 30 or 90 day window with deployments to model at least four
        full weeks.
      </p>
    );
  return (
    <>
      <section className="en-card en-stack">
        <div className="en-row">
          <h2>Deployment forecast</h2>
          <select
            aria-label="Horizon"
            value={weeks}
            onChange={(e) => set(+e.target.value)}
          >
            {[1, 2, 4, 8].map((w) => (
              <option key={w} value={w}>
                Next {w} week{w > 1 ? "s" : ""}
              </option>
            ))}
          </select>
        </div>
        <p>
          From the {data.history.length} complete weeks ending {dateKey(a.end)}
        </p>
        {weeks > data.history.length ||
        data.history.filter(Boolean).length < 2 ? (
          <p>
            Insufficient active history. Choose a shorter horizon or a longer
            reporting period.
          </p>
        ) : (
          <div className="en-split">
            {[data.low, data.mid, data.high].map((v, i) => (
              <div key={i}>
                <strong className="en-number">{v}</strong>
                <p>{["P10 · low", "P50 · median", "P90 · high"][i]}</p>
              </div>
            ))}
          </div>
        )}
        <div className="en-history">
          {data.history.map((v, i) => (
            <div
              key={i}
              style={{
                height:
                  Math.max(2, (v / Math.max(1, ...data.history)) * 100) + "%",
              }}
            >
              <span>{v}</span>
            </div>
          ))}
        </div>
        <p>
          Recorded deployments per week, oldest first. Partial weeks at the
          beginning are omitted.
        </p>
      </section>
      <section className="en-card en-stack">
        <h2>How much trust to place in the range</h2>
        <p>
          {data.validation ? (
            <>
              Across {data.validation.count} rolling {weeks}-week holdouts the
              median estimate missed by {data.validation.mae.toFixed(1)}{" "}
              deployments on average. Repeating the last observed week missed by{" "}
              {data.validation.baseline.toFixed(1)}. The P10–P90 range covered{" "}
              {(100 * data.validation.coverage).toFixed(0)}% of outcomes.
              Overlapping windows are correlated.
            </>
          ) : (
            "Too little history to backtest this horizon. Treat this range as exploratory."
          )}
        </p>
        <p>
          2,000 simulations draw whole weeks with replacement and sum the
          counts. The middle 80% assumes similar conditions. Missing days count
          as zero. Sparse history, holidays and changing teams can make the
          interval misleading.
        </p>
      </section>
    </>
  );
}
