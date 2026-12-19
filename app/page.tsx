import { workspaceIndex } from "@/lib/workspace-index";
import { Workbench } from "@/components/engineering/Workbench";

export const metadata = {
  title: "Engineering overview",
  alternates: { canonical: "/" },
};
export default function Page() {
  return (
    <Workbench
      view="overview"
      catalog={workspaceIndex()}
    />
  );
}
