import type { Metadata } from "next";
import Link from "next/link";
import "@/styles/home.css";
import {
  ALL_STYLES,
  getAllComponents,
  getCategories,
} from "@/lib/content";
import { ALL_TARGETS } from "@/lib/targets";

export const metadata: Metadata = {
  title: "Library overview",
  description:
    "The component library at a glance: what it holds, the three ways in, what it builds and what you get back.",
  // Without its own canonical this page inherits the root layout's "/", which
  // tells search engines /library is a duplicate of the Engineering home.
  alternates: { canonical: "/library" },
};

/**
 * Library overview — the "spec sheet" front door to the component library.
 * Light ground, numbered sections, real counts read from content/docs.
 * The composer lives behind the primary CTA; the portal is at /portal.
 */

const DOMAINS = [
  {
    name: "Websites & marketing",
    blurb:
      "Hero, nav, cards, forms, footer. The shapes a client site is actually made of.",
    categories: ["Marketing & Content", "Navigation", "Layout & Structure"],
  },
  {
    name: "Data reports & dashboards",
    blurb:
      "Metrics, tables, tabs, filters, status. The reporting spine, wired to your data.",
    categories: ["Data Display", "Feedback & Status"],
  },
  {
    name: "Mobile apps",
    blurb:
      "Tab bars, sheets, toasts, switches — with 44px targets held at every size.",
    categories: ["Actions", "Inputs & Forms", "Overlays & Popouts"],
  },
];

const ENTRIES = [
  {
    key: "A",
    name: "Pick assets",
    blurb:
      "Browse, add to the build, set skin and target per piece. Deliberate, and the fastest to audit afterward.",
  },
  {
    key: "B",
    name: "Describe the intent",
    blurb:
      "A sentence in, a proposed asset list out. Approve, cut, generate. Best when the shape isn't decided yet.",
  },
  {
    key: "C",
    name: "Start from a template",
    blurb:
      "A known shape with the parts pre-chosen. Swap what differs. Best when the job rhymes with the last one.",
  },
];

// Derived, never hard-coded: the inventory (npm run inventory) flags any page
// constant that advertises more targets or categories than actually exist.
const GENERATING = ALL_TARGETS.filter((t) => t.emit);

export default function LibraryOverview() {
  const components = getAllComponents();
  const categories = getCategories();

  const written = components.length;
  const audited = components.filter(
    (c) => c.status === "audited" || c.status === "reusable",
  ).length;
  const auditedPct = written ? Math.round((audited / written) * 100) : 0;
  const countIn = (names: string[]) =>
    components.filter((c) => names.includes(c.category)).length;

  return (
    <main className="lp">
      <section className="lp-hero">
        <div className="lp-hero__lead">
          <p className="lp-eyebrow">01 · What this is</p>
          <h1 className="lp-h1">One library. Three ways in. Four things out.</h1>
          <p className="lp-pull">
            I stopped rebuilding the same button and started building the thing
            that builds it.
          </p>
          <p className="lp-body">
            Every component in here is documented to a seventeen-section bar
            and climbs a status ladder that ends in an accessibility audit. The
            composer generates {GENERATING.map((t) => t.label).join(", ")} today,
            across {ALL_STYLES.length} visual skins; {ALL_TARGETS.length - GENERATING.length}{" "}
            more targets are specified and not generated yet. Choosing is the
            work.
          </p>
          <div className="lp-cta">
            <Link href="/build" className="btn btn--primary btn--lg lp-btn">
              Start an Adventure
            </Link>
            <Link href="/knowledge" className="lp-link">
              Read the specs →
            </Link>
          </div>
        </div>

        <aside className="lp-manifest">
          <p className="lp-eyebrow lp-eyebrow--tight">The manifest</p>
          <dl className="lp-manifest__list">
            <div>
              <dt>Component specs</dt>
              <dd>{written}</dd>
            </div>
            <div>
              <dt>Visual skins</dt>
              <dd>{ALL_STYLES.length}</dd>
            </div>
            <div>
              <dt>Targets generating</dt>
              <dd>
                {GENERATING.length} / {ALL_TARGETS.length}
              </dd>
            </div>
            <div>
              <dt>Categories</dt>
              <dd>{categories.length}</dd>
            </div>
            <div>
              <dt>Status ladder</dt>
              <dd className="lp-manifest__ladder">Idea → Reusable</dd>
            </div>
          </dl>
          <div className="lp-meter">
            <div className="lp-meter__head">
              <span>Audited or reusable</span>
              <span>{auditedPct}%</span>
            </div>
            <div className="lp-meter__track">
              <div
                className="lp-meter__fill"
                style={{ width: `${auditedPct}%` }}
              />
            </div>
          </div>
        </aside>
      </section>

      <section className="lp-section">
        <h2 className="lp-eyebrow">02 · How you drive it</h2>
        <div className="lp-entries">
          {ENTRIES.map((e) => (
            <div key={e.key} className="lp-entry">
              <span className="lp-entry__key">{e.key}</span>
              <h3 className="lp-h3">{e.name}</h3>
              <p className="lp-body lp-body--sm">{e.blurb}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section">
        <h2 className="lp-eyebrow">03 · What it builds</h2>
        <div className="lp-domains">
          {DOMAINS.map((d) => (
            <Link key={d.name} href="/knowledge" className="lp-domain">
              <h3 className="lp-h3">{d.name}</h3>
              <p className="lp-body lp-body--sm">{d.blurb}</p>
              <span className="lp-domain__count">
                {countIn(d.categories)} parts ready
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="lp-section lp-section--last">
        <h2 className="lp-eyebrow">04 · What you get back</h2>
        <ul className="lp-outputs">
          <li className="lp-chip lp-chip--solid">Runnable scaffold · .zip</li>
          <li className="lp-chip">Spec document · .md</li>
          <li className="lp-chip">
            Assembled code · {GENERATING.length} targets
          </li>
          <li className="lp-chip lp-chip--outline">Pushed repo · not yet</li>
        </ul>
        <p className="lp-pull lp-pull--closing">
          Most libraries hand you a picture of the thing. This one hands you the
          thing.
        </p>
        <Link href="/portal" className="lp-link lp-link--portal">
          Already running builds? Open the portal →
        </Link>
      </section>
    </main>
  );
}
