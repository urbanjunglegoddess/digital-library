"use client";

import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import type { Context } from "./shared";
import {
  isSample,
  libraryProgress,
  nextActions,
  recentWork,
} from "@/lib/engineering/next-actions";

type Props = {
  ctx: Context;
  catalog: { href: string; group: string }[];
  openProjects: () => void;
};

/**
 * The top of the overview (roadmap #31): the active project, what to do next,
 * what it already holds and how much of the library it draws on. Delivery
 * metrics follow below, labelled as sample data when they are.
 */
export function ProjectHome({ ctx, catalog, openProjects }: Props) {
  const { project } = ctx;
  const sample = isSample(project);
  const actions = nextActions(project);
  const recent = recentWork(project);
  const library = libraryProgress(project, catalog);
  return (
    <section className="en-home" aria-labelledby="en-home-title">
      <h2 id="en-home-title" className="en-sr">
        Active project: {project.name}
      </h2>
      {sample && (
        <p className="en-sample-note" role="note">
          <FlaskConical aria-hidden />
          <span>
            <strong>Sample data.</strong> {project.name} is fictional: its
            releases, reviews and requirements describe no real team. Nothing
            here is your work.
          </span>
        </p>
      )}
      <div className="en-home-grid">
        <div className="en-card en-stack">
          <h3>Next steps</h3>
          {actions.length ? (
            <ol className="en-next">
              {actions.map((a) => (
                <li key={a.key}>
                  {a.href ? (
                    <Link href={a.href}>
                      <span>{a.label}</span>
                      <ArrowRight aria-hidden />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={a.command === "projects" ? openProjects : ctx.upload}
                    >
                      <span>{a.label}</span>
                      <ArrowRight aria-hidden />
                    </button>
                  )}
                  <small>{a.detail}</small>
                </li>
              ))}
            </ol>
          ) : (
            <p>Everything this project tracks is up to date.</p>
          )}
        </div>
        <div className="en-card en-stack">
          <h3>Recent work</h3>
          {recent.length ? (
            <ul className="en-recent">
              {recent.map((r) => (
                <li key={r.key}>
                  <Link href={r.href}>{r.label}</Link>
                  <small>{r.detail}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              Nothing yet. A site review, a brief, a requirement or an imported
              deployment will show up here.
            </p>
          )}
        </div>
        <div className="en-card en-stack">
          <h3>Library</h3>
          <p>
            {library.components} components · {library.terms} terms ·{" "}
            {library.playbooks} playbooks
          </p>
          <p>
            {library.used.length
              ? "This project's reviews matched " +
                library.used.length +
                " of them."
              : "No library components matched to this project yet."}
          </p>
          {library.used.length > 0 && (
            <ul className="en-chips">
              {library.used.slice(0, 6).map((slug) => (
                <li key={slug}>
                  <Link href={"/knowledge/" + slug}>{slug.replace(/-/g, " ")}</Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="en-link" href="/library">
            Library overview <ArrowRight aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
