import { useState } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { infoSchema } from "@/lib/studio/brief";
import { Modal } from "./shared";
import type brief from "@/starters/intake/app/brief.json";
type Pages = typeof brief.pages;

export function PageEditor({
  pages,
  onChange,
  show,
}: {
  pages: Pages;
  onChange: (pages: Pages) => void;
  show: (index: number) => void;
}) {
  const [index, edit] = useState<number | null>(null);
  const [error, warn] = useState("");
  const page = index === null ? undefined : pages[index];
  function close() {
    warn("");
    edit(null);
  }
  return (
    <div className="en-stack">
      <h3>Supporting pages</h3>
      <p>Add up to six pages. Navigation follows this order.</p>
      {pages.map((p, i) => (
        <div className="en-row" key={p.slug}>
          <button className="en-link" onClick={() => show(i)}>
            {p.title}
          </button>
          <div className="en-flex">
            <button
              className="en-link"
              aria-label={"Edit " + p.title}
              onClick={() => edit(i)}
            >
              Edit
            </button>
            {[-1, 1].map((step) => (
              <button
                className="en-icon"
                key={step}
                disabled={!pages[i + step]}
                aria-label={"Move " + p.title + (step > 0 ? " down" : " up")}
                onClick={() => {
                  const next = [...pages];
                  next.splice(i, 1);
                  next.splice(i + step, 0, p);
                  onChange(next);
                  show(i + step);
                }}
              >
                {step === 1 ? <ArrowDown /> : <ArrowUp />}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button
        className="en-btn"
        disabled={pages.length >= 6}
        onClick={() => edit(pages.length)}
      >
        Add page
      </button>
      {index !== null && (
        <Modal
          title={page ? "Edit supporting page" : "New supporting page"}
          close={close}
        >
          <form
            className="en-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const result = infoSchema.safeParse(
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              if (!result.success) {
                warn(
                  "Enter a title and body. The URL slug accepts lowercase letters, digits and single hyphens.",
                );
                return;
              }
              if (
                pages.some((p, i) => i !== index && p.slug === result.data.slug)
              ) {
                warn("Choose a unique URL slug.");
                return;
              }
              const next = [...pages];
              next[index] = result.data;
              onChange(next);
              show(index);
              close();
            }}
          >
            <label>
              Page title
              <input
                name="title"
                defaultValue={page?.title}
                required
                maxLength={60}
              />
            </label>
            <label>
              URL slug
              <input
                name="slug"
                placeholder="our-process"
                defaultValue={page?.slug}
                required
                maxLength={60}
              />
            </label>
            <label>
              Layout
              <select name="layout" defaultValue={page?.layout}>
                <option value="article">Paragraphs</option>
                <option value="steps">Numbered steps</option>
              </select>
            </label>
            <label>
              Page content
              <textarea
                name="body"
                required
                maxLength={2000}
                rows={6}
                defaultValue={page?.body}
              />
            </label>
            <p>
              Use a new line for each paragraph or step. Check the copy before
              sharing.
            </p>
            {error && <p role="alert">{error}</p>}
            <button className="en-btn primary">Save page</button>
            {page && (
              <button
                type="button"
                className="en-link"
                onClick={() => {
                  if (
                    window.confirm(
                      "Remove this page from the project and navigation?",
                    )
                  ) {
                    onChange(pages.filter((_, i) => i !== index));
                    show(-1);
                    close();
                  }
                }}
              >
                Remove page
              </button>
            )}
          </form>
        </Modal>
      )}
    </div>
  );
}
