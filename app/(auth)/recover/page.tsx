import "@/styles/auth.css";
import { Recovery } from "./Recovery";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ update?: string; expired?: string }>;
}) {
  const params = await searchParams;
  return (
    <main className="page page--auth">
      <Recovery
        change={params.update === "1"}
        expired={params.expired === "1"}
      />
    </main>
  );
}
