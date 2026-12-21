import type { ReactNode } from "react";
import brief from "./brief.json";
import "./style.css";
export const metadata = {
  title: brief.brand + " · " + brief.title,
  description: brief.intro,
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
