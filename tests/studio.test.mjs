import test from "node:test";
import assert from "node:assert/strict";
import { projectZip } from "../lib/studio/package.ts";
import { suggest } from "../lib/studio/brief.ts";
import config from "../starters/intake/app/brief.json" with { type: "json" };
test("suggestions include reasons and never assume an empty brief", () => {
  assert.throws(() => suggest({ purpose: "" }));
  assert.equal(suggest({ purpose: "Metrics dashboard" }).starter, "dashboard");
  const review = suggest({
    purpose: "Client intake and costs",
    components: ["image"],
  });
  assert.ok(
    review.budget && review.picks.some((p) => p.slug === "image" && p.reason),
  );
});
test("complete application only uses packaged files and validated settings", async () => {
  const bytes = await projectZip(config);
  for (const file of [
    "package-lock.json",
    "tests/form.test.mjs",
    "app/brief.json",
    "app/api/intake/route.ts",
  ])
    assert.ok(bytes.includes(Buffer.from(file)));
  assert.ok(!bytes.includes(Buffer.from(".env.local")));
  await assert.rejects(
    projectZip({ ...config, sections: ["Goals", "Goals", "Goals"] }),
  );
});
import { configSchema } from "../lib/studio/brief.ts";
test("supporting pages validate unique paths and preserve order across upgrades", async () => {
  const p = config.pages[0];
  assert.deepEqual(
    configSchema.parse({ ...config, pages: undefined }).pages,
    [],
  );
  for (const pages of [
    [p, p],
    [{ ...p, slug: "../secret" }],
    [{ ...p, layout: "html" }],
  ])
    await assert.rejects(projectZip({ ...config, pages }));
  const pages = [{ ...p, slug: "about" }, p];
  assert.deepEqual(configSchema.parse({ ...config, pages }).pages, pages);
  assert.ok(
    (await projectZip({ ...config, pages })).includes(
      Buffer.from("app/info/[slug]/page.tsx"),
    ),
  );
});
