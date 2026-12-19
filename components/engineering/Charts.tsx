import { useId, useState } from "react";
import {
  ArrowUpRight,
  ArrowDownRight,
  Rocket,
  Clock3,
  TriangleAlert,
  TimerReset,
  ChevronDown,
} from "lucide-react";
import {
  display,
  metrics,
  day,
  stamp,
  summarize,
  type Analysis,
} from "@/lib/engineering/metrics";
import { Modal } from "./shared";

// Horizontal tangents at each observation keep interpolation inside the data range.
function line(values: number[], max: number, height: number, width: number) {
  const step = width / (values.length - 1);
  const y = (i: number) => height * (1 - values[i] / max);
  return values.reduce((d, _, i) => {
    if (!i) return "M0 " + y(0);
    const x = i * step;
    return (
      d +
      " C" +
      (x - step * 0.56) +
      " " +
      y(i - 1) +
      " " +
      (x - step * 0.44) +
      " " +
      y(i) +
      " " +
      x +
      " " +
      y(i)
    );
  }, "");
}
function Spark({ data }: { data: number[] }) {
  const id = useId();
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const d = line(
    data.map((v) => v - min),
    Math.max(...data) - min || 1,
    31,
    110,
  );
  return (
    <svg
      className="en-spark"
      aria-hidden="true"
      viewBox="-2 -3 114 45"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".26" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + " L110 42 H0Z"} fill={`url(#${id})`} />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const icons = [Rocket, Clock3, TriangleAlert, TimerReset];
const colors = ["#52dfb1", "#7eaaff", "#ffb468", "#bd96ff"];

export function Cards({ a }: { a: Analysis }) {
  const [info, open] = useState<number | null>(null);
  const series = a.buckets.slice(-a.days).map((bucket, i) => {
    // Use rolling seven-day windows for sparse failures and recovery.
    const span = Math.min(i + 1, 7);
    const rolling = summarize(
      a.buckets.slice(a.days + i + 1 - span, a.days + i + 1).flat(),
      span,
    );
    return [bucket.length, summarize(bucket, 1)[1], rolling[2], rolling[3]];
  });
  return (
    <div className="en-cards">
      {metrics.map(([name], i) => {
        const Icon = icons[i];
        const now = a.values[i],
          then = a.baseline[i];
        const delta =
          now !== null && then && a.previous.length
            ? Math.round(((now - then) / then) * 1000) / 10
            : null;
        const up = delta !== null && delta > 0;
        return (
          <button key={name} className="en-card en-kpi" onClick={() => open(i)}>
            <span className="en-flex">
              <Icon style={{ color: colors[i] }} />
              {name}
            </span>
            <span className="en-row" style={{ color: colors[i] }}>
              <strong>
                {i === 0 ? (
                  <>
                    {now?.toFixed(1)}
                    <small>/day</small>
                  </>
                ) : (
                  display(now, i)
                )}
              </strong>
              <Spark
                data={series.flatMap((v) => (v[i] === null ? [] : [v[i]]))}
              />
            </span>
            <span className="en-flex en-delta">
              {delta === null ? (
                "No comparison"
              ) : (
                <>
                  <b
                    className={
                      delta === 0 ? "" : up === (i === 0) ? "en-good" : "en-bad"
                    }
                  >
                    {delta !== 0 &&
                      (up ? <ArrowUpRight /> : <ArrowDownRight />)}
                    {Math.abs(delta)}%
                  </b>{" "}
                  vs prev. {a.days} days
                </>
              )}
            </span>
          </button>
        );
      })}
      {info !== null && (
        <Modal title={metrics[info][0]} close={() => open(null)}>
          <p>{metrics[info][1]}</p>
          <p>
            Current {a.days} days · {display(a.values[info], info)} (
            {a.current.length} releases)
          </p>
          <p>
            Prior {a.days} days ·{" "}
            {a.previous.length ? display(a.baseline[info], info) : "—"} (
            {a.previous.length} releases)
          </p>
          <p>
            Relative change is shown when the prior value is positive. The
            sparkline shows{" "}
            {info < 2
              ? "daily values"
              : "trailing values over up to seven days within this period"}
            , skipping unavailable observations.
          </p>
          <a
            className="en-link"
            href="https://dora.dev/guides/dora-metrics-four-keys/"
            target="_blank"
            rel="noreferrer"
          >
            DORA delivery metrics guide ↗
          </a>
        </Modal>
      )}
    </div>
  );
}

export function Activity({ a }: { a: Analysis }) {
  const [weekly, set] = useState(false);
  const [index, hover] = useState<number | null>(null);
  const size = weekly && a.days > 7 ? 7 : 1;
  const n = Math.ceil(a.days / size);
  const groups = Array.from({ length: n }, (_, i) => {
    const start = i * size;
    const end = Math.min(start + size, a.days);
    const count = (offset: number) =>
      a.buckets
        .slice(start + offset, end + offset)
        .reduce((v, b) => v + b.length, 0);
    return {
      time: a.start + start * day,
      current: count(a.days),
      prior: count(0),
    };
  });
  const now = groups.map((d) => d.current),
    then = groups.map((d) => d.prior);
  const step = Math.max(1, Math.ceil(Math.max(...now, ...then) / 4));
  const max = step * 4;
  const d = line(now, max, 180, 600);
  const i = Math.min(index ?? 0, n - 1);
  const x = (i / (n - 1)) * 100;
  const point = groups[i];
  return (
    <section className="en-card en-activity">
      <div className="en-row">
        <h2>Deployment activity</h2>
        {a.days > 7 && (
          <label className="en-select">
            <select
              aria-label="Chart interval"
              value={size}
              onChange={(e) => {
                set(e.target.value === "7");
                hover(null);
              }}
            >
              <option value="1">Daily</option>
              <option value="7">Weekly</option>
            </select>
            <ChevronDown />
          </label>
        )}
      </div>
      <div className="en-flex en-legend">
        <span>This period</span>
        <span>Previous period</span>
      </div>
      <div
        className="en-plot"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          hover(
            Math.max(
              0,
              Math.round(((e.clientX - box.x) / box.width) * (n - 1)),
            ),
          );
        }}
        onPointerLeave={() => hover(null)}
        tabIndex={0}
        role="slider"
        aria-label="Deployments by period"
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={i + 1}
        aria-valuetext={
          stamp(point.time) + ": " + point.current + " vs " + point.prior
        }
        onFocus={() => hover(0)}
        onBlur={() => hover(null)}
        onKeyDown={(e) => {
          if (["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) {
            e.preventDefault();
            hover(
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? n - 1
                  : Math.max(
                      0,
                      Math.min(n - 1, i + (e.key === "ArrowRight" ? 1 : -1)),
                    ),
            );
          }
        }}
      >
        {[4, 3, 2, 1, 0].map((j) => (
          <div className="en-gridline" key={j} style={{ bottom: j * 25 + "%" }}>
            <span>{j * step}</span>
          </div>
        ))}
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="volume" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#35e0ae" stopOpacity=".33" />
              <stop offset="1" stopColor="#35e0ae" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <path d={d + " L600 180 H0Z"} fill="url(#volume)" />
          <path
            d={line(then, max, 180, 600)}
            fill="none"
            stroke="#8092b1"
            strokeWidth="1.8"
            strokeDasharray="5 5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={d}
            fill="none"
            stroke="#50e3b7"
            strokeWidth="2.6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {Array.from({ length: Math.min(6, n) }, (_, k) => {
          const j = Math.round((k * (n - 1)) / Math.min(5, n - 1));
          return (
            <span
              className="en-tick"
              key={j}
              style={{ left: (j / (n - 1)) * 100 + "%" }}
            >
              {stamp(groups[j].time)}
            </span>
          );
        })}
        {index !== null && (
          <>
            <div className="en-cursor" style={{ left: x + "%" }}>
              <b style={{ bottom: (point.current / max) * 100 + "%" }} />
            </div>
            <div
              className="en-tooltip"
              style={x < 50 ? { left: x + "%" } : { right: 100 - x + "%" }}
            >
              <strong>
                {stamp(point.time)}
                {size > 1
                  ? " – " + stamp(Math.min(a.end, point.time + 6 * day))
                  : ""}
              </strong>
              <p>This period · {point.current}</p>
              <p>Previous · {point.prior}</p>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
