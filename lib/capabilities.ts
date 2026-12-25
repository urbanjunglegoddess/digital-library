/**
 * Export capability, shared by Build Hub, Template Hub, the preview file list
 * and the export route (roadmap #26). Every control that offers a download asks
 * `exportReadiness()` first, so the UI never enables an action the server will
 * refuse, and the reason it shows is the same one the server would give.
 */
import { hasRenderer } from "./composer";
import { ALL_TARGETS, TARGETS_BY_KEY } from "./targets";

export const GENERATING_TARGETS = ALL_TARGETS.filter((t) => t.emit);

const labels = GENERATING_TARGETS.map((t) => t.label);
/** "HTML + CSS, React (JSX) or React + TypeScript" */
export const GENERATING_NAMES =
  labels.length > 1 ? labels.slice(0, -1).join(", ") + " or " + labels.at(-1) : labels.join("");

export interface Readiness {
  ready: boolean;
  /** One sentence for the person: what will download, or what to change. */
  reason: string;
  /** Names of components that block export (reference-only). */
  blocked: string[];
}

export function exportReadiness(
  stack: { slug: string; name?: string }[],
  target: string,
): Readiness {
  const t = TARGETS_BY_KEY[target];
  if (!stack.length) return { ready: false, reason: "Add a component to export.", blocked: [] };
  if (!t) return { ready: false, reason: `Choose ${GENERATING_NAMES} to export.`, blocked: [] };
  if (!t.emit)
    return {
      ready: false,
      reason: `${t.label} is not generated yet. Choose ${GENERATING_NAMES} to export.`,
      blocked: [],
    };
  const blocked = [...new Set(stack.filter((s) => !hasRenderer(s.slug)).map((s) => s.name ?? s.slug))];
  if (blocked.length)
    return {
      ready: false,
      reason: `Remove reference-only ${blocked.length === 1 ? "component" : "components"} to export: ${blocked.join(", ")}.`,
      blocked,
    };
  return {
    ready: true,
    reason: `Downloads ${stack.length} ${stack.length === 1 ? "component" : "components"} as ${t.label}.`,
    blocked: [],
  };
}
