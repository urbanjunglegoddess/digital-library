import { z } from "zod";
import { hasRenderer, specFor } from "./composer";
import { ALL_STYLES } from "./styles";
import { ALL_TARGETS } from "./targets";
import type { StackItem } from "@/components/build/types";

const schema = z.object({
  title: z.string().trim().min(1).max(80).default("Composition"),
  target: z
    .string()
    .default("react-ts")
    .refine(
      (key) => ALL_TARGETS.some((t) => t.key === key && t.emit),
      "Choose an assembled code target.",
    ),
  skin: z.enum(ALL_STYLES).default("ujg"),
  stack: z
    .array(
      z.object({
        slug: z.string().max(100),
        props: z
          .record(z.string(), z.union([z.boolean(), z.string().max(2048)]))
          .default({}),
      }),
    )
    .min(1)
    .max(200),
});
export function composition(input: unknown, published: Set<string>) {
  const { title, target, skin, stack } = schema.parse(input);
  const items: StackItem[] = stack.map(({ slug, props }, i) => {
    if (!hasRenderer(slug) || !published.has(slug))
      throw Error(
        "Remove reference-only or missing components before exporting.",
      );
    const { fields, defaults } = specFor(slug);
    for (const [key, value] of Object.entries(props)) {
      const field = fields.find((f) => f.key === key);
      if (
        !field ||
        typeof value !== typeof defaults[key] ||
        (field.options && !field.options.includes(String(value)))
      )
        throw Error("Invalid component option.");
    }
    return {
      slug,
      uid: "item" + i,
      name: slug,
      category: "",
      props: { ...defaults, ...props },
    };
  });
  return { title, skin, target, stack: items };
}
