import type brief from "./brief.json";
import "./form.css";

export type Config = Omit<typeof brief, "pages"> & {
  pages: { title: string; slug: string; layout: string; body: string }[];
};
type Navigation = {
  config: Config;
  active?: number;
  onPage?: (index: number) => void;
};
export function PageLinks({ config, active = -1, onPage }: Navigation) {
  if (!config.pages.length) return null;
  const links = [
    { title: "Start a request", href: "/" },
    ...config.pages.map((p) => ({ title: p.title, href: "/info/" + p.slug })),
  ];
  return (
    <nav className="intake-links" aria-label="Project information">
      {links.map(({ title, href }, i) =>
        i === active + 1 ? (
          <strong key={href} aria-current="page">
            {title}
          </strong>
        ) : onPage ? (
          <button type="button" key={href} onClick={() => onPage(i - 1)}>
            {title}
          </button>
        ) : (
          <a key={href} href={href}>
            {title}
          </a>
        ),
      )}
    </nav>
  );
}
export function Information({
  config,
  active,
  onPage,
}: Navigation & { active: number }) {
  const page = config.pages[active];
  const paragraphs = page.body
    .split("\n")
    .map((v) => v.trim())
    .filter(Boolean);
  return (
    <article className="intake" data-theme={config.theme}>
      <div className="intake-brand">{config.brand}</div>
      <h1>{page.title}</h1>
      {page.layout === "steps" ? (
        <ol className="intake-steps">
          {paragraphs.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      ) : (
        paragraphs.map((s, i) => <p key={i}>{s}</p>)
      )}
      <PageLinks config={config} active={active} onPage={onPage} />
    </article>
  );
}
