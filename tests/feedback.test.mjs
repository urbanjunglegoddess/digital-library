import { test } from "node:test";
import assert from "node:assert/strict";
import { describeFailure, requestBlob, signInHref } from "../lib/feedback.ts";

// Roadmap #35: every failure names what didn't happen, what was kept, and one
// recovery action; a download is reported only once its body has arrived.

const ctx = { action: "export", kept: "Your build is still here" };

test("each failure names a recovery action and keeps the person's work", () => {
  const cases = [
    [{ online: false }, "offline", "retry", /You're offline, so the export didn't happen\. Your build is still here\. Reconnect, then retry\./],
    [{}, "network", "retry", /couldn't reach the server\. Your build is still here\. Retry\./],
    [{ status: 401 }, "auth", "sign-in", /signed out, so the export didn't happen\. Your build is still here\. Sign in, then retry\./],
    [{ status: 403 }, "auth", "sign-in", /Sign in, then retry/],
    [{ status: 422, detail: "Choose a supported target" }, "rejected", "fix", /^Choose a supported target\. Nothing was changed\. Adjust the settings above, then retry\.$/],
    [{ status: 400, fix: "Check the URL" }, "rejected", "fix", /The export was refused\. Nothing was changed\. Check the URL, then retry\./],
    [{ status: 503 }, "server", "retry", /failed on the server \(HTTP 503\)\. Your build is still here\. Retry in a moment\./],
  ];
  for (const [extra, kind, recovery, message] of cases) {
    const f = describeFailure({ ...ctx, ...extra });
    assert.equal(f.kind, kind, JSON.stringify(extra));
    assert.equal(f.recovery, recovery);
    assert.match(f.message, message);
    // Never reads as success.
    assert.doesNotMatch(f.message, /\b(saved|downloaded|done)\b(?! file)/i);
  }
});

const ok = (body = "PK\u0003\u0004zip") => async () => new Response(body, { status: 200 });

test("requestBlob succeeds only with a complete, non-empty body", async () => {
  const r = await requestBlob(ok(), "/x", {}, ctx, () => true);
  assert.equal(r.ok, true);
  assert.equal(await r.blob.text(), "PK\u0003\u0004zip");

  const empty = await requestBlob(ok(""), "/x", {}, ctx, () => true);
  assert.equal(empty.ok, false);
  assert.match(empty.failure.message, /interrupted, so no file was saved/);

  // A stream that errors mid-body is a failed download, not a success.
  const broken = async () =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode("PK"));
          c.error(new Error("connection reset"));
        },
      }),
    );
  const cut = await requestBlob(broken, "/x", {}, ctx, () => true);
  assert.equal(cut.ok, false);
  assert.equal(cut.failure.recovery, "retry");
});

test("requestBlob maps lost connectivity, expired auth and server errors", async () => {
  const offline = await requestBlob(async () => { throw new TypeError("Failed to fetch"); }, "/x", {}, ctx, () => false);
  assert.equal(offline.failure.kind, "offline");

  const auth = await requestBlob(async () => Response.json({ message: "Sign in" }, { status: 401 }), "/x", {}, ctx, () => true);
  assert.equal(auth.failure.recovery, "sign-in");

  const refused = await requestBlob(async () => Response.json({ message: "Vue is not generated yet" }, { status: 422 }), "/x", {}, ctx, () => true);
  assert.match(refused.failure.message, /^Vue is not generated yet\./);

  const down = await requestBlob(async () => new Response("<html>", { status: 502 }), "/x", {}, ctx, () => true);
  assert.equal(down.failure.kind, "server");
  assert.match(down.failure.message, /HTTP 502/);
});

test("sign-in links return to the page the person was on", () => {
  assert.equal(signInHref("/engineering/studio"), "/login?next=%2Fengineering%2Fstudio");
});
