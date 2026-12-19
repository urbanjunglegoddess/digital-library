import { getAllComponents } from "@/lib/content";
import { Workbench } from "@/components/engineering/Workbench";

export const metadata = {
  title: "Engineering overview",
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
