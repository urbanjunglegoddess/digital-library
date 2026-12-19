import { TARGETS_BY_KEY } from "@/lib/targets";
import { pickSnippet } from "@/lib/snippets";
import { hasRenderer } from "@/lib/composer";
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
  const body = stack.map((i) => elementSource(i, jsx)).join("\n    ");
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
  const t = TARGETS_BY_KEY[target];
  if (!t?.emit || stack.some((s) => !hasRenderer(s.slug))) return [];
  return [
    identifier(title) + "." + t.ext,
    "styles/tokens.css",
    "styles/screen.css",
    "README.md",
  ];
}
