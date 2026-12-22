import type { Metadata } from "next";
import "@/styles/auth.css";
import { Recovery } from "./Recovery";

export const metadata: Metadata = {
  title: "Recover your account",
  description: "Request a sign-in link or set a new password.",
  robots: { index: false, follow: false },
};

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
