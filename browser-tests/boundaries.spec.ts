import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { isPublished } from "../lib/publication";

/**
 * Roadmap #27: what a visitor can reach over plain HTTP. These run with no
 * database secrets (as on a public PR). The signed-in, two-account half lives in
 * `npm run verify:rls` and `npm run verify:app`, which need a staging project.
 */

const DOCS = join(process.cwd(), "content/docs");
const docs = readdirSync(DOCS)
  .filter((f) => /\.mdx?$/.test(f) && !f.startsWith("_") && !/^readme/i.test(f))
  .map((f) => {
    const { data } = matter(readFileSync(join(DOCS, f), "utf8"));
    return { slug: (data.slug as string) ?? f.replace(/\.mdx?$/, ""), status: data.status as string };
  });
const published = docs.filter((d) => isPublished(d.status)).map((d) => d.slug).sort();
const drafts = docs.filter((d) => !isPublished(d.status)).map((d) => d.slug);

/** A session cookie the auth server will reject: stands in for expired and forged ones. */
const STALE = { Cookie: "sb-cmluzusujsbxscljszbn-auth-token=base64-eyJhY2Nlc3NfdG9rZW4iOiJleHBpcmVkIn0" };

test("the sitemap lists exactly the published components", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const listed = [...xml.matchAll(/\/knowledge\/([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  expect(listed).toEqual(published);
});

test("unpublished and unknown component URLs are not served", async ({ request }) => {
  for (const slug of [...drafts, "not-a-component"]) {
    expect((await request.get(`/knowledge/${slug}`)).status(), slug).toBe(404);
  }
});

test("a stale session is treated as signed out and never cached", async ({ request }) => {
  const me = await request.get("/api/auth/me", { headers: STALE });
  expect(await me.json()).toMatchObject({ signed_in: false, is_admin: false });
  expect(me.headers()["cache-control"]).toContain("no-store");

  for (const path of ["/portal", "/dashboard", "/settings"]) {
    const res = await request.get(path, { headers: STALE });
    const cache = res.headers()["cache-control"] ?? "";
    expect(cache, path).toContain("private");
    expect(cache, path).toContain("no-store");
    expect(cache, path).not.toMatch(/public|s-maxage/);
    expect(await res.text(), path).toContain('name="robots" content="noindex');
  }
});

test("account APIs answer explicitly and privately, never with a crash or shared cache", async ({ request }) => {
  for (const path of ["/api/collections", "/api/templates", "/api/preferences", "/api/assets", "/api/account/export"]) {
    const res = await request.get(path, { headers: STALE });
    expect(res.status(), path).not.toBe(500);
    const body = await res.json();
    // Unconfigured: 503 with a reason. Configured: 401, or 200 with nothing private.
    if (res.status() === 200) expect(JSON.stringify(body), path).not.toMatch(/"(owner_id|email)"/);
    else expect([401, 503], path).toContain(res.status());
    expect(res.headers()["cache-control"], path).toMatch(/private.*no-store|no-store.*private/);
  }
});

test("public catalog pages are cacheable and carry no viewer data", async ({ request }) => {
  const res = await request.get(`/knowledge/${published[0]}`, { headers: STALE });
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toMatch(/s-maxage/);
  expect(await res.text()).not.toMatch(/"signed_in":true|display_name":"[^"]/);
});
