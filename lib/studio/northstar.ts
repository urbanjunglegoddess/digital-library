import fixture from "@/demos/northstar/project.json";
import brief from "@/starters/intake/app/brief.json";
import { projectSchema } from "@/lib/engineering/storage";
import { configSchema } from "./brief";
import { itemSchema } from "@/lib/engineering/work";
import { z } from "zod";

const sampleSchema = projectSchema.extend({
  studio: projectSchema.shape.studio.unwrap().extend({ config: configSchema }),
  work: z.array(itemSchema).min(1),
  synthetic: z.literal(true),
});

// Use the same brief for the in-app copy, the importable backup and the site.
export function northstarProject() {
  return sampleSchema.parse({
    ...fixture,
    studio: { ...fixture.studio, config: brief },
  });
}
