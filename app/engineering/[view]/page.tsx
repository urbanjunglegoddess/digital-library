import { notFound } from "next/navigation";
import { views, type View } from "@/lib/engineering/routes";
import { getAllComponents } from "@/lib/content";
import { Workbench } from "@/components/engineering/Workbench";

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(views)
    .filter((v) => v !== "overview")
    .map((view) => ({ view }));
}
type Props = { params: Promise<{ view: View }> };
export async function generateMetadata({ params }: Props) {
  const { view } = await params;
  return {
    title: views[view],
    alternates: { canonical: "/engineering/" + view },
  };
}
export default async function Page({ params }: Props) {
  const { view } = await params;
  if (!Object.hasOwn(views, view)) notFound();
  return (
    <Workbench
      view={view}
      catalog={getAllComponents().map(({ slug, name }) => ({ slug, name }))}
    />
  );
}
