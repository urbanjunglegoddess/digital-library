import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /auth/callback — where every email link and OAuth redirect lands.
 *
 * Handles both shapes Supabase can send back:
 *   ?code=…                 PKCE: OAuth sign-in and the newer email links.
 *   ?token_hash=…&type=…    The email OTP flow (confirmation, recovery, invite).
 *
 * Either way the exchange happens here on the server, so the session cookie is
 * set by the framework and the tokens never pass through client JavaScript.
 */
export const dynamic = "force-dynamic";

/** Never bounce a freshly-authenticated user off-site. */
function safeNext(raw: string | null): string {
  if (
    !raw ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    /[\\\x00-\x1f]/.test(raw)
  )
    return "/account";
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const expired = next.startsWith("/recover")
    ? NextResponse.redirect(origin + "/recover?expired=1")
    : null;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  // The provider itself reported a failure (user cancelled, config wrong).
  const providerError =
    searchParams.get("error_description") ?? searchParams.get("error");
  if (providerError) {
    return (
      expired ??
      NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(providerError)}`,
      )
    );
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return (
      expired ??
      NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(error.message)}`,
      )
    );
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return (
      expired ??
      NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(error.message)}`,
      )
    );
  }

  return (
    expired ??
    NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("That sign-in link was incomplete or has already been used.")}`,
    )
  );
}
