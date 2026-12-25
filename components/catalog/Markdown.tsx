import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Accessibility fixes for generated markup (roadmap #34): code blocks and
 * tables (which scroll sideways on narrow screens) can be reached and
 * scrolled with the keyboard, and task-list
 * checkboxes, which are read-only, say whether the item is done.
 */
const components: Components = {
  pre: ({ node: _node, ...props }) => <pre tabIndex={0} {...props} />,
  table: ({ node: _node, ...props }) => <table tabIndex={0} {...props} />,
  input: ({ node: _node, ...props }) =>
    props.type === "checkbox" ? (
      <input {...props} aria-label={props.checked ? "Done" : "Not done"} />
    ) : (
      <input {...props} />
    ),
};

/**
 * Renders a ported deep-spec doc body. The content is treated as GitHub-
 * flavored Markdown (tables, task lists, etc.) — not MDX — so arbitrary
 * ported prose and code never break the build. Raw HTML is ignored by default,
 * which keeps untrusted-looking content safe.
 */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="doc-prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
