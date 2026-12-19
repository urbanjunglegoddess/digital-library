import type { readLab } from "./review";
import { loadBuffer } from "cheerio";

export function analyzePage(body: Buffer, url: string) {
  const $ = loadBuffer(body);
  $("style,template,noscript").remove();
  const scripts = $("script[src]").length;
  const blocking = $(
    "head script[src]:not([defer]):not([async]):not([type=module])",
  );
  $("script").remove();
  const clean = (s?: string) =>
    s?.trim().replace(/\s+/g, " ").slice(0, 180) ?? "";
  // Identify at most three examples by source order. Avoid serializing arbitrary
  // markup, text, query strings, or form values into a report.
  const positions = new Map<object, string>();
  const counts = new Map<string, number>();
  $("img,button,a,input,textarea,select").each((_, element) => {
    const tag = element.name;
    const index = (counts.get(tag) ?? 0) + 1;
    counts.set(tag, index);
    positions.set(element, tag + " #" + index);
  });
  function examples(elements: object[]) {
    return elements.length
      ? " · In source order: " +
          elements
            .slice(0, 3)
            .map((e) => positions.get(e))
            .join(", ")
      : "";
  }
  const title = clean($("title").first().text());
  const images = $("img").length;
  const links = $("a[href]").length;
  const findings: {
    area: string;
    label: string;
    pass: boolean;
    evidence: string;
    fix: string;
  }[] = [];
  function check(
    area: string,
    label: string,
    pass: boolean,
    evidence: string,
    fix: string,
  ) {
    findings.push({ area, label, pass, evidence, fix: pass ? "" : fix });
  }
  const access = "Accessibility",
    seo = "SEO",
    perf = "Performance";
  const lang = clean($("html").attr("lang"));
  check(
    access,
    "Page language",
    !!lang,
    lang || "No language declared",
    'Set lang on <html> to the primary language, e.g. lang="en".',
  );
  const main = $("main,[role=main]").length;
  check(
    access,
    "Main landmark",
    main === 1,
    main + " main landmarks",
    "Wrap the primary content in one visible <main>.",
  );
  if (images) {
    const missing = $("img:not([alt])");
    check(
      access,
      "Image alternatives",
      !missing.length,
      missing.length +
        " of " +
        images +
        " missing alt" +
        examples(missing.get()),
      'Describe meaningful images. Use alt="" for decorative images.',
    );
    const unsized = $("img:not([width]),img:not([height])");
    check(
      perf,
      "Image dimensions",
      !unsized.length,
      unsized.length +
        " images without explicit dimensions" +
        examples(unsized.get()),
      "Reserve space with width and height or verify a CSS aspect ratio prevents layout shift.",
    );
  }
  const labels = new Set(
    $("label[for]")
      .map((_, el) => $(el).attr("for"))
      .get(),
  );
  const controls = $(
    "input:not([type=hidden]):not([type=submit]):not([type=reset]):not([type=button]),textarea,select",
  );
  if (controls.length) {
    const unnamed = controls.filter((_, el) => {
      const c = $(el);
      return (
        !c.closest("label").length &&
        !labels.has(c.attr("id") ?? "") &&
        !clean(c.attr("aria-label")) &&
        !clean(c.attr("aria-labelledby"))
      );
    });
    check(
      access,
      "Form labels",
      !unnamed.length,
      unnamed.length +
        " of " +
        controls.length +
        " without a detected label" +
        examples(unnamed.get()),
      "Connect a visible label to each input with matching for and id attributes.",
    );
  }
  const actions = $("button,a[href]");
  if (actions.length) {
    const unnamed = actions.filter((_, el) => {
      const c = $(el);
      return (
        !clean(c.text()) &&
        !clean(c.attr("aria-label")) &&
        !clean(c.attr("aria-labelledby")) &&
        !clean(c.find("img[alt]").attr("alt")) &&
        !clean(c.attr("title"))
      );
    });
    check(
      access,
      "Button and link names",
      !unnamed.length,
      unnamed.length +
        " of " +
        actions.length +
        " without a detected name" +
        examples(unnamed.get()),
      "Give icon-only actions a descriptive accessible name.",
    );
  }
  check(
    seo,
    "Page title",
    !!title,
    title || "No title",
    "Add a descriptive, page-specific title in the head.",
  );
  const description = clean($('meta[name="description"]').attr("content"));
  check(
    seo,
    "Meta description",
    !!description,
    description || "Missing description",
    "Summarize the page in a meta description.",
  );
  const heads = $("h1").length;
  check(
    seo,
    "Primary heading",
    heads === 1 && !!clean($("h1").text()),
    heads + " H1 headings",
    "Prefer one descriptive H1 for the page topic.",
  );
  const canonical = clean($('link[rel~="canonical"]').attr("href"));
  check(
    seo,
    "Canonical URL",
    !!canonical,
    canonical || "Missing canonical link",
    "Specify the preferred URL if multiple URLs share this content.",
  );
  const viewport = clean($('meta[name="viewport"]').attr("content"));
  check(
    "Mobile",
    "Responsive viewport",
    /width\s*=\s*device-width/i.test(viewport),
    viewport || "No viewport directive",
    "Set width=device-width, initial-scale=1 and allow zoom.",
  );
  check(
    perf,
    "HTML size",
    body.length <= 100000,
    (body.length / 1000).toFixed(1) +
      " kB uncompressed · 100 kB review threshold",
    "Review inline data and redundant markup. Measure compressed bytes in browser tools.",
  );
  check(
    perf,
    "Parser-blocking scripts",
    !blocking.length,
    blocking.length + " potential blocking scripts in head",
    "Consider defer or module scripts for noncritical work.",
  );
  const levels = $("h1,h2,h3,h4,h5,h6")
    .map((_, h) => Number(h.name[1]))
    .get();
  const jumps = levels.filter((v, i) => v > (i ? levels[i - 1] : 0) + 1);
  check(
    access,
    "Heading order",
    !jumps.length,
    levels.length
      ? "Heading levels " + levels.slice(0, 30).join(" → ")
      : "No headings detected",
    "Nest headings by section depth. Avoid skipped levels.",
  );
  const nav = $("nav,[role=navigation]");
  const unnamedNav = nav.filter(
    (_, n) =>
      !clean($(n).attr("aria-label")) && !clean($(n).attr("aria-labelledby")),
  );
  if (nav.length > 1)
    check(
      access,
      "Navigation landmarks",
      !unnamedNav.length,
      unnamedNav.length + " of " + nav.length + " without a name",
      "Give each distinct navigation region a descriptive name.",
    );
  const components = Object.entries({
    header: "header",
    navigation: "nav",
    button: "button",
    image: "img",
    form: "form",
    field: "input,select,textarea",
    table: "table",
    video: "video",
    link: "a[href]",
    footer: "footer",
  })
    .filter(([, selector]) => $(selector).length)
    .map(([slug]) => slug);
  return {
    url,
    title,
    bytes: body.length,
    images,
    links,
    scripts,
    components,
    findings,
    at: new Date().toISOString(),
  };
}
export type SiteReport = ReturnType<typeof analyzePage> & {
  lab?: ReturnType<typeof readLab>[];
};
