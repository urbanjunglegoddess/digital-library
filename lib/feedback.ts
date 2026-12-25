/**
 * Shared failure and download handling (roadmap #35).
 *
 * Every surface that talks to the server (search, analyzer, forms, downloads)
 * describes a failure the same way: it says what did not happen, confirms that
 * the person's work is still on screen, and names one recovery action. A
 * failure never reads as success: callers report "done" only after the
 * response has been fully received.
 */

export type Recovery = "retry" | "sign-in" | "fix";

export type Failure = {
  kind: "offline" | "auth" | "rejected" | "server" | "network";
  /** One or two sentences, ending with the recovery action. */
  message: string;
  recovery: Recovery;
};

export type FailureContext = {
  /** What was attempted, as a noun phrase: "export", "save", "analysis". */
  action: string;
  /** What the person still has, as a sentence: "Your build is still here." */
  kept: string;
  /** HTTP status, when a response arrived. */
  status?: number;
  /** The server's own explanation, when it sent one. */
  detail?: string;
  /** `navigator.onLine`, when known. */
  online?: boolean;
  /** How to correct refused input: "Check the URL". */
  fix?: string;
};

const sentence = (text: string) => {
  const t = text.trim();
  return /[.!?]$/.test(t) ? t : t + ".";
};

/** Classify a failed request and word it with its recovery action. */
export function describeFailure(ctx: FailureContext): Failure {
  const { action, status, online } = ctx;
  const kept = sentence(ctx.kept);
  if (status === undefined) {
    if (online === false)
      return {
        kind: "offline",
        recovery: "retry",
        message: `You're offline, so the ${action} didn't happen. ${kept} Reconnect, then retry.`,
      };
    return {
      kind: "network",
      recovery: "retry",
      message: `The ${action} couldn't reach the server. ${kept} Retry.`,
    };
  }
  if (status === 401 || status === 403)
    return {
      kind: "auth",
      recovery: "sign-in",
      message: `Your session has expired or you're signed out, so the ${action} didn't happen. ${kept} Sign in, then retry.`,
    };
  if (status === 400 || status === 413 || status === 422)
    return {
      kind: "rejected",
      recovery: "fix",
      message: `${sentence(ctx.detail || `The ${action} was refused`)} Nothing was changed. ${ctx.fix ?? "Adjust the settings above"}, then retry.`,
    };
  return {
    kind: "server",
    recovery: "retry",
    message: `The ${action} failed on the server (HTTP ${status}). ${kept} Retry in a moment.`,
  };
}

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export type BlobResult =
  | { ok: true; blob: Blob }
  | { ok: false; failure: Failure };

/** Read a JSON `message` or `error` field from a failed response, if any. */
async function detailOf(res: Response): Promise<string | undefined> {
  try {
    const body = (await res.json()) as { message?: unknown; error?: unknown };
    const text = body.message ?? body.error;
    return typeof text === "string" ? text : undefined;
  } catch {
    return undefined;
  }
}

/**
 * POST or GET a file. Resolves `ok` only once the whole body has arrived, so a
 * connection that drops mid-download is reported as a failure, not a success.
 */
export async function requestBlob(
  fetcher: Fetcher,
  url: string,
  init: RequestInit,
  ctx: Omit<FailureContext, "status" | "detail" | "online">,
  online: () => boolean | undefined = () =>
    typeof navigator === "undefined" ? undefined : navigator.onLine,
): Promise<BlobResult> {
  let res: Response;
  try {
    res = await fetcher(url, init);
  } catch {
    return { ok: false, failure: describeFailure({ ...ctx, online: online() }) };
  }
  if (!res.ok)
    return {
      ok: false,
      failure: describeFailure({ ...ctx, status: res.status, detail: await detailOf(res) }),
    };
  try {
    const blob = await res.blob();
    if (blob.size === 0) throw new Error("empty");
    return { ok: true, blob };
  } catch {
    return {
      ok: false,
      failure: {
        kind: "network",
        recovery: "retry",
        message: `The download was interrupted, so no file was saved. ${sentence(ctx.kept)} Retry.`,
      },
    };
  }
}

/** Hand a fully received file to the browser. */
export function saveBlob(blob: Blob, filename: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Where to sign in and come straight back to the current page. */
export function signInHref(path: string) {
  return `/login?next=${encodeURIComponent(path)}`;
}
