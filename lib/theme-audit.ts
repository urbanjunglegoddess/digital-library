/**
 * Theme audit (roadmap #33): reads the per-skin `--sk-*` tokens from
 * styles/tokens.css and measures WCAG 2.2 contrast for the text each skin
 * puts on its surfaces. Pure and client-safe: the reference page, the unit
 * tests and the browser matrix all use it.
 *
 * Colours are parsed from hex, rgb()/rgba() and gradients (every stop is
 * checked and the worst one counts). Translucent colours are composited over
 * the surface they sit on. A token the parser cannot read is reported, never
 * guessed.
 */

export const REQUIRED_TOKENS = [
  "--sk-surf",
  "--sk-surf-fg",
  "--sk-dim",
  "--sk-ctl",
  "--sk-ctl-fg",
  "--sk-ctl-bd",
  "--sk-ctl-r",
  "--sk-ctl-sh",
  "--sk-ctl-hov",
  "--sk-field-bg",
  "--sk-field-bd",
  "--sk-card-bg",
  "--sk-card-bd",
  "--sk-card-r",
  "--sk-card-sh",
  "--sk-track",
  "--sk-case",
] as const;

type RGBA = [number, number, number, number];

/** Text pairs every skin must make readable, with the WCAG minimum for each. */
export const PAIRS = [
  { key: "body", fg: "--sk-surf-fg", bg: "--sk-surf", min: 4.5, label: "Body text on page" },
  { key: "card", fg: "--sk-card-fg", bg: "--sk-card-bg", over: "--sk-surf", min: 4.5, label: "Text on card" },
  { key: "field", fg: "--sk-field-fg", bg: "--sk-field-bg", over: "--sk-surf", min: 4.5, label: "Text in field" },
  { key: "control", fg: "--sk-ctl-fg", bg: "--sk-ctl", over: "--sk-surf", min: 4.5, label: "Button label" },
  { key: "hover", fg: "--sk-ctl-fg", bg: "--sk-ctl-hov", over: "--sk-surf", min: 4.5, label: "Button label, hover" },
  { key: "dim", fg: "--sk-dim", bg: "--sk-surf", min: 3, label: "Secondary text (large or non-essential)" },
] as const;

export type PairResult = {
  key: string;
  label: string;
  min: number;
  ratio: number | null;
  pass: boolean;
};

export type ThemeAudit = {
  key: string;
  tokens: Record<string, string>;
  missing: string[];
  pairs: PairResult[];
  /** Pairs that fall short: shown as labelled limits, never hidden. */
  limits: string[];
};

/** `[data-style="k"] { --sk-…: …; }` blocks → token maps, by skin. */
export function parseSkinTokens(css: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  const block = /\[data-style="([a-z0-9-]+)"\]\s*\{([^}]*)\}/g;
  for (const m of css.matchAll(block)) {
    if (!m[2].includes("--sk-")) continue;
    const tokens = (out[m[1]] ??= {});
    for (const d of m[2].matchAll(/(--sk-[a-z-]+)\s*:\s*([^;]+);/g)) tokens[d[1]] = d[2].trim();
  }
  return out;
}

function hex(h: string): RGBA | null {
  const s = h.replace("#", "");
  const full = s.length <= 4 ? s.split("").map((c) => c + c).join("") : s;
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(full)) return null;
  const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), full.length === 8 ? n(6) / 255 : 1];
}

/** Every colour in a token value (one for a solid, each stop for a gradient). */
export function colours(value: string): RGBA[] {
  const out: RGBA[] = [];
  const re = /#[0-9a-f]{3,8}\b|rgba?\(([^)]+)\)|\b(white|black|transparent)\b/gi;
  for (const m of value.matchAll(re)) {
    const t = m[0].toLowerCase();
    if (t.startsWith("#")) {
      const c = hex(t);
      if (c) out.push(c);
    } else if (t.startsWith("rgb")) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
      if (p.length >= 3) out.push([p[0], p[1], p[2], p[3] ?? 1]);
    } else if (t === "white") out.push([255, 255, 255, 1]);
    else if (t === "black") out.push([0, 0, 0, 1]);
    else out.push([0, 0, 0, 0]);
  }
  return out;
}

const over = (top: RGBA, base: RGBA): RGBA => {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i] * a + base[i] * (1 - a)).concat(1) as RGBA;
};

function luminance([r, g, b]: RGBA) {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function contrast(a: RGBA, b: RGBA) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Worst-case ratio of `fg` on `bg`, with translucent layers composited. */
export function worstRatio(fg: string, bg: string, under?: string): number | null {
  const bases = under ? colours(under).filter((c) => c[3] === 1) : [];
  const backs = colours(bg).flatMap((c) =>
    c[3] === 1 ? [c] : (bases.length ? bases : [[255, 255, 255, 1] as RGBA]).map((b) => over(c, b)),
  );
  if (!backs.length) return null;
  let worst = Infinity;
  for (const back of backs)
    for (const f of colours(fg)) worst = Math.min(worst, contrast(f[3] === 1 ? f : over(f, back), back));
  return Number.isFinite(worst) ? Math.round(worst * 100) / 100 : null;
}

/** Optional tokens and what they fall back to, as in styles/tokens.css. */
const FALLBACK: Record<string, string> = {
  "--sk-card-fg": "--sk-surf-fg",
  "--sk-field-fg": "--sk-surf-fg",
};

export function auditTheme(key: string, raw: Record<string, string> = {}): ThemeAudit {
  const missing = REQUIRED_TOKENS.filter((t) => !(t in raw));
  const tokens = { ...raw };
  for (const [t, f] of Object.entries(FALLBACK)) tokens[t] ??= raw[f];
  const pairs = PAIRS.map((p) => {
    const ratio =
      tokens[p.fg] && tokens[p.bg]
        ? worstRatio(tokens[p.fg], tokens[p.bg], "over" in p ? tokens[p.over] : undefined)
        : null;
    return { key: p.key, label: p.label, min: p.min, ratio, pass: ratio !== null && ratio >= p.min };
  });
  return {
    key,
    tokens,
    missing,
    pairs,
    limits: pairs.filter((p) => !p.pass).map((p) => `${p.label}: ${p.ratio ?? "unreadable"} (needs ${p.min}:1)`),
  };
}
