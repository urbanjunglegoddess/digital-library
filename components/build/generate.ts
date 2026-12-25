import { TARGETS_BY_KEY } from "@/lib/targets";
import { pickSnippet } from "@/lib/snippets";
import { hasRenderer, inputKinds } from "@/lib/composer";
import { exportReadiness } from "@/lib/capabilities";
import type { DocSnippet, StackItem } from "./types";

export type SnippetsBySlug = Record<string, DocSnippet[]>;
export const identifier = (title: string) =>
  "Screen" + title.replace(/[^A-Za-z0-9]/g, "").slice(0, 64);
export const escapeText = (s: unknown) =>
  String(s ?? "").replace(/[&<>"'{}]/g, (c) => "&#" + c.charCodeAt(0) + ";");

// Shared native elements keep downloaded components independent of this app.
// JSX string expressions preserve characters such as quotes, braces and newlines.
export function elementSource(item: StackItem, jsx: boolean) {
  const p = item.props;
  const id = item.slug + "-" + item.uid;
  const text = (s: unknown) =>
    jsx ? "{" + JSON.stringify(String(s ?? "")) + "}" : escapeText(s);
  const tag = (
    name: string,
    attrs: Record<string, unknown>,
    children?: string,
  ) => {
    const props = Object.entries(attrs)
      .filter(([, v]) => v !== undefined && v !== false)
      .map(([key, v]) => {
        const k = jsx
          ? ((
              {
                class: "className",
                for: "htmlFor",
                checked: "defaultChecked",
              } as Record<string, string>
            )[key] ?? key)
          : key;
        return (
          " " +
          k +
          (v === true ? "" : "=" + (jsx ? text(v) : '"' + escapeText(v) + '"'))
        );
      })
      .join("");
    return (
      "<" +
      name +
      props +
      (children === undefined ? " />" : ">" + children + "</" + name + ">")
    );
  };
  const label = text(p.label);
  const note = p.help ? tag("small", {}, text(p.help)) : "";
  const wrap = (name: string, child: string) => tag(name, {}, child);
  const link = (s: string) => tag("a", { href: "#" + id }, s);
  const caption = wrap("strong", label);
  const options = (values: string[]) =>
    values
      .map((v) =>
        wrap("label", tag("input", { name: id, type: "radio", value: v }) + v),
      )
      .join("");
  if (Object.hasOwn(inputKinds, item.slug)) {
    const type = inputKinds[item.slug];
    return wrap(
      "label",
      label +
        " " +
        tag("input", {
          name: id,
          type,
          role: item.slug === "switch" ? "switch" : undefined,
        }) +
        note,
    );
  }
  switch (item.slug) {
    case "select":
      return wrap(
        "label",
        label +
          tag(
            "select",
            { name: id },
            ["Website", "Application", "Report"]
              .map((v) => wrap("option", v))
              .join(""),
          ) +
          note,
      );
    case "rating":
    case "radio-buttons":
      return wrap(
        "fieldset",
        wrap("legend", label) +
          options(
            item.slug === "rating"
              ? ["1", "2", "3", "4", "5"]
              : ["Email", "Phone"],
          ) +
          note,
      );
    case "slider-range":
      return wrap(
        "fieldset",
        wrap("legend", label) +
          ["Minimum", "Maximum"]
            .map((v) =>
              wrap("label", v + tag("input", { type: "range", name: id + v })),
            )
            .join("") +
          note,
      );
    case "table":
    case "pricing-table": {
      const prices = item.slug === "pricing-table";
      const row = (a: string, b: string, header = false) =>
        wrap(
          "tr",
          tag("th", { scope: header ? "col" : "row" }, a) +
            (header ? tag("th", { scope: "col" }, b) : wrap("td", b)),
        );
      return (
        wrap(
          "table",
          wrap("caption", label) +
            wrap(
              "thead",
              row(
                prices ? "Plan" : "Phase",
                prices ? "Monthly" : "Status",
                true,
              ),
            ) +
            wrap(
              "tbody",
              prices
                ? row("Starter", "$10") + row("Team", "$25")
                : row("Design", "Done") + row("Build", "In progress"),
            ),
        ) + note
      );
    }
    case "stats-metric-card":
      return wrap("dl", wrap("dt", label) + wrap("dd", text(p.help || "12")));
    case "progress-bar":
      return wrap(
        "label",
        label + tag("progress", { max: 100, value: 60 }, "60%") + note,
      );
    case "accordion":
    case "tooltip":
    case "tree-view":
      return wrap(
        "details",
        wrap("summary", label) +
          (item.slug === "tree-view"
            ? wrap("ul", wrap("li", "README.md") + wrap("li", "package.json"))
            : wrap(
                "p",
                text(
                  p.help ||
                    "Describe the requirements and acceptance criteria.",
                ),
              )),
      );
    case "card":
      return wrap(
        "article",
        wrap("h3", label) +
          wrap("p", text(p.help || "Scope, owner and next steps")),
      );
    case "kbd":
      return wrap("kbd", label) + note;
    case "code-block":
      return wrap("pre", wrap("code", label)) + note;
    case "link":
      return link(label) + tag("span", { id }, note);
    case "back-to-top":
      return tag("a", { href: "#" }, label);
    case "list":
    case "timeline":
    case "stepper-wizard":
      return wrap(
        "section",
        caption +
          wrap(
            item.slug === "list" ? "ul" : "ol",
            ["Plan", "Build", "Review"].map((v) => wrap("li", v)).join(""),
          ) +
          note,
      );
    case "navigation":
    case "breadcrumb":
    case "pagination":
      return (
        tag(
          "nav",
          { "aria-label": p.label, id },
          (item.slug === "pagination"
            ? ["1", "2", "3"]
            : ["Home", "Projects", "Contact"]
          )
            .map((v) => link(v))
            .join(" · "),
        ) + note
      );
    case "form":
      return tag(
        "form",
        { "aria-label": p.label },
        wrap(
          "label",
          "Email " +
            tag("input", { type: "email", name: "email", required: true }),
        ) +
          tag("button", { type: "submit" }, label) +
          note,
      );
    case "footer":
    case "header":
      return wrap(item.slug, caption + note);
    case "hero-banner":
      return wrap("section", wrap("h1", label) + note);
    case "testimonial":
      return wrap("blockquote", label + note);
    case "spinner":
    case "skeleton":
      return tag(
        "div",
        { role: "status" },
        label + tag("progress", { "aria-label": p.label }, "") + note,
      );
    case "message-bar":
    case "announcement-bar":
    case "toast":
      return tag("div", { role: "status" }, label + note);
    case "tag-chip":
    case "info-label":
      return wrap("span", caption + note);
    case "avatar":
      return (
        tag(
          "span",
          { role: "img", "aria-label": p.label },
          text(
            String(p.label)
              .split(" ")
              .map((v) => v[0])
              .join("")
              .slice(0, 2),
          ),
        ) + note
      );
  }
  switch (item.slug) {
    case "field":
    case "textarea": {
      const help = p.error
        ? "Enter a valid " + (p.type ?? "value") + "."
        : p.help;
      return tag(
        "div",
        { class: "field" },
        tag("label", { for: id }, label) +
          tag(
            item.slug === "field" ? "input" : "textarea",
            {
              id,
              name: id,
              required: p.required,
              type: p.type,
              placeholder: p.placeholder,
              "aria-invalid": p.error ? "true" : undefined,
              "aria-describedby": help ? id + "-help" : undefined,
            },
            item.slug === "field" ? undefined : "",
          ) +
          (help
            ? tag(
                "small",
                { id: id + "-help", role: p.error ? "alert" : undefined },
                text(help),
              )
            : ""),
      );
    }
    case "checkbox":
      return tag(
        "label",
        {},
        tag("input", { type: "checkbox", name: id, checked: p.checked }) +
          label +
          (p.help ? tag("small", {}, text(p.help)) : ""),
      );
    case "button":
      return tag(
        "button",
        {
          class:
            "btn btn--" +
            p.variant +
            " btn--" +
            p.size +
            (p.block ? " btn--block" : ""),
          type: "button",
          disabled: p.loading,
          "aria-busy": p.loading ? "true" : undefined,
        },
        label,
      );
    case "alert":
      return tag(
        "div",
        {
          role: p.tone === "danger" ? "alert" : "status",
          class: "alert alert--" + p.tone,
        },
        label,
      );
    case "badge":
      return tag("span", { class: "badge badge--" + p.tone }, label);
    case "divider":
      return p.label ? tag("div", { role: "separator" }, label) : tag("hr", {});
    case "blockquote":
      return tag(
        "blockquote",
        {},
        label + (p.help ? tag("cite", {}, text(p.help)) : ""),
      );
    default:
      throw Error("No generator for " + item.slug);
  }
}

export function generate(
  stack: StackItem[],
  target: string,
  skin: string,
  title: string,
  snippets?: SnippetsBySlug,
) {
  if (!TARGETS_BY_KEY[target]?.emit) {
    return stack
      .map(
        (i) =>
          pickSnippet(snippets?.[i.slug], target)?.code ??
          "Reference unavailable for " + i.name,
      )
      .join("\n\n");
  }
  const unsupported = stack.filter((s) => !hasRenderer(s.slug));
  if (unsupported.length)
    return (
      "Reference only. Remove or replace " +
      unsupported.map((s) => s.name).join(", ") +
      " before generating code."
    );
  const jsx = target !== "html";
  // Ids come from position, not the editor's random uids, so the preview text is
  // byte-for-byte what the export route ships for the same stack.
  const body = stack
    .map((i, n) => elementSource({ ...i, uid: "item" + n }, jsx))
    .join("\n    ");
  if (!jsx)
    return (
      '<div class="stack" data-style="' +
      escapeText(skin) +
      '">\n    ' +
      body +
      "\n</div>"
    );
  return (
    "export function " +
    identifier(title) +
    '() {\n  return <div className="stack" data-style={' +
    JSON.stringify(skin) +
    "}>\n    " +
    body +
    "\n  </div>;\n}\n"
  );
}
export function fileList(stack: StackItem[], target: string, title: string) {
  if (!exportReadiness(stack, target).ready) return [];
  const t = TARGETS_BY_KEY[target];
  return [
    identifier(title) + "." + t.ext,
    "styles/tokens.css",
    "styles/screen.css",
    "README.md",
  ];
}
