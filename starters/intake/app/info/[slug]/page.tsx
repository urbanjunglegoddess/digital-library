import { notFound } from "next/navigation";
import brief from "../../brief.json";
import { Information, type Config } from "../../Information";
const config: Config = brief;
type Props = { params: Promise<{ slug: string }> };
async function current({ params }: Props) {
  const { slug } = await params;
  const index = config.pages.findIndex((p) => p.slug === slug);
  if (index < 0) notFound();
  return index;
}
export async function generateMetadata(props: Props) {
  return {
    title: config.pages[await current(props)].title + " · " + brief.brand,
  };
}
export default async function Page(props: Props) {
  return (
    <main>
      <Information config={brief} active={await current(props)} />
    </main>
  );
}
