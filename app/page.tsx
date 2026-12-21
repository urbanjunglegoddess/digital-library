import type { Metadata } from "next";
import { getAllComponents } from "@/lib/content";
import { Workbench } from "@/components/engineering/Workbench";

export const metadata: Metadata = {
  // `absolute`: the root layout's title template does not apply to the root
  // page itself, so the site name is spelled out here.
  title: { absolute: "Engineering — Digital Asset Library" },
  description:
    "The engineering workbench: delivery metrics, public website reviews, forecasts, playbooks and calculators. Project data stays in your browser.",
  alternates: { canonical: "/" },
};
export default function Page() {
  return (
    <Workbench
      view="overview"
      catalog={getAllComponents().map(({ slug, name }) => ({ slug, name }))}
    />
  );
}
