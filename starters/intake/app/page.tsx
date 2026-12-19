import Intake from "./Intake";
import brief from "./brief.json";
export default function Home() {
  return <Intake config={brief} />;
}
