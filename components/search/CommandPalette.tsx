"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { findEntries, type SearchEntry } from "@/lib/engineering/find";
import { loadIndex, loadPrivate } from "@/lib/search/load";

/**
 * Universal search and command palette (roadmap #32). One dialog for both
 * shells, opened with Ctrl+K / ⌘K from any page. Public results come from the
 * static index (or its offline copy); a signed-in viewer's own templates and
 * collections are added in memory, from owner-scoped APIs.
 *
 * Keyboard: type to filter, ↑/↓ to move, Enter to open, Esc to close. The
 * input is an ARIA combobox and the result count is announced.
 */
type Status = "loading" | "ready" | "saved" | "unavailable";

const SUGGESTED = ["Knowledge Hub", "Dictionary", "Template Hub", "Build Hub", "Website Analyzer", "Workspace"];

let memo: { entries: SearchEntry[]; status: Status } | null = null;

/**
 * Counts shortcut presses made while the palette is shut. The dialog's close
 * event arrives a task after it closes; a press in between would otherwise be
 * lost, because the shell's state still reads "open" (#32).
 */
let reopenRequests = 0;

export function usePaletteShortcut(open: () => void) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (document.querySelector("dialog[open]:not(.palette)")) return;
        e.preventDefault();
        const palette = document.querySelector<HTMLDialogElement>("dialog.palette");
        if (palette && !palette.open) reopenRequests++;
        open();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
}

export function CommandPalette({
  open,
  onClose,
  extra = [],
}: {
  open: boolean;
  onClose: () => void;
  /** Entries only this shell knows about, e.g. the open project's views. */
  extra?: SearchEntry[];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // The reopen count when the dialog last opened (see reopenRequests).
  const seen = useRef(0);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState<Status>(memo?.status ?? "loading");
  const [entries, setEntries] = useState<SearchEntry[]>(memo?.entries ?? []);
  const [mine, setMine] = useState<SearchEntry[]>([]);
  const [mineFailed, setMineFailed] = useState(false);
  const listId = useId();

  const load = useCallback(() => {
    setStatus("loading");
    loadIndex()
      .then((r) => {
        const s: Status = r.source === "network" ? "ready" : "saved";
        memo = { entries: r.entries, status: s };
        setEntries(r.entries);
        setStatus(s);
      })
      .catch(() => setStatus("unavailable"));
    loadPrivate()
      .then((rows) => {
        setMine(rows);
        setMineFailed(false);
      })
      .catch(() => setMineFailed(true));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      seen.current = reopenRequests;
      el.showModal();
      setQuery("");
      setActive(0);
      if (!memo || memo.status !== "ready") load();
      else loadPrivate().then(setMine, () => setMineFailed(true));
      requestAnimationFrame(() => input.current?.focus());
    } else if (!open && el.open) el.close();
  }, [open, load]);

  const all = useMemo(() => {
    const seen = new Set<string>();
    return [...mine, ...extra, ...entries].filter((e) => {
      const k = e.href + "|" + e.name;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [mine, extra, entries]);

  const results = useMemo(() => {
    if (query.trim()) return findEntries(all, query, 30);
    return SUGGESTED.map((n) => all.find((e) => e.name === n)).filter(Boolean) as SearchEntry[];
  }, [all, query]);

  useEffect(() => setActive(0), [query]);

  function go(entry: SearchEntry | undefined) {
    if (!entry) return;
    onClose();
    location.assign(entry.href);
  }

  const optionId = (i: number) => listId + "-o" + i;
  const announce =
    status === "loading"
      ? "Loading search…"
      : status === "unavailable" && !all.length
        ? "Search is unavailable."
        : query.trim()
          ? results.length
            ? results.length + (results.length === 30 ? "+" : "") + " results"
            : "No results"
          : "Suggestions";

  return (
    <dialog
      ref={ref}
      className="palette"
      aria-label="Search everything"
      onClose={() => {
        const el = ref.current;
        // A late close event for a dialog that has since reopened: ignore it.
        if (!el || el.open) return;
        // Ctrl+K pressed after the dialog shut but before this event: the
        // shell never saw state change, so reopen here instead of closing.
        if (reopenRequests !== seen.current) {
          seen.current = reopenRequests;
          el.showModal();
          requestAnimationFrame(() => input.current?.focus());
          return;
        }
        onClose();
      }}
      // Esc goes through state like every other close, so the shell and the
      // dialog stay in step.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="palette__box">
        <input
          ref={input}
          className="palette__input"
          // Not type="search": there Esc first clears the text instead of closing.
          type="text"
          enterKeyHint="go"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={results.length ? optionId(active) : undefined}
          aria-label="Search tools, components, terms and templates"
          placeholder="Search tools, components, terms, templates…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => Math.min(i + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              go(results[active]);
            }
          }}
        />
        <p className="palette__status" role="status" aria-live="polite">
          {announce}
        </p>
        {status === "saved" && (
          <p className="palette__note" role="note">
            Offline: showing the catalog saved on this device. New content appears once you are back online.
          </p>
        )}
        {mineFailed && (
          <p className="palette__note" role="note">
            Your saved templates and collections could not be loaded. Public results still work.
          </p>
        )}
        {status === "unavailable" && !all.length ? (
          <div className="palette__empty" role="alert">
            <p>Search could not load and there is no saved copy on this device.</p>
            <div className="palette__actions">
              <button type="button" onClick={load}>
                Try again
              </button>
              <Link href="/knowledge" onClick={onClose}>Browse the Knowledge Hub</Link>
            </div>
          </div>
        ) : status === "loading" && !all.length ? null : results.length ? (
          <ul id={listId} role="listbox" aria-label="Results" className="palette__list">
            {!query.trim() && <li role="presentation" className="palette__heading">Go to</li>}
            {results.map((r, i) => (
              <li
                key={r.href + r.name}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                className="palette__option"
                onMouseMove={() => setActive(i)}
                onClick={() => go(r)}
              >
                <span className="palette__name">{r.name}</span>
                <span className="palette__group">
                  {r.private ? "🔒 " : ""}
                  {r.group}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="palette__empty">
            <p>No results for “{query.trim()}”. Try one word, such as a component, a term or a language.</p>
            <div className="palette__actions">
              <Link href={"/search?q=" + encodeURIComponent(query.trim())} onClick={onClose}>Full-text search</Link>
              <Link href="/knowledge" onClick={onClose}>Browse the Knowledge Hub</Link>
            </div>
          </div>
        )}
        <p className="palette__keys" aria-hidden>
          ↑↓ move · Enter open · Esc close
        </p>
      </div>
    </dialog>
  );
}
