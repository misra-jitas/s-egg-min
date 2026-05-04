import { NextResponse, type NextRequest } from "next/server";

import { getClientIp, getUserAgent, writeAudit } from "@/lib/auth/security";
import { createClient } from "@/lib/supabase/server";

// Supabase email verification + magic-link + OAuth callback.
//
// Confirmation links arrive at this route with one of two shapes depending on
// the auth provider:
//   - PKCE/server flow: ?code=<...>  (we exchange for a session here)
//   - Implicit/email flow: tokens in the URL fragment, exchanged client-side
//     by @supabase/ssr's onAuthStateChange in the browser. We just redirect.
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextRaw = url.searchParams.get("next");
  const next = nextRaw && nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/";
  const errorParam = url.searchParams.get("error");

  if (errorParam) {
    console.warn("auth/callback: error param", errorParam);
    const target = new URL("/sign-in", url.origin);
    target.searchParams.set("error", errorParam.slice(0, 64));
    return NextResponse.redirect(target);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.warn("auth/callback: exchangeCodeForSession failed", error.message);
      const target = new URL("/sign-in", url.origin);
      target.searchParams.set("error", "exchange_failed");
      return NextResponse.redirect(target);
    }

    const ip = await getClientIp();
    const userAgent = await getUserAgent();

    // Distinguish event flavor: a brand-new email confirmation vs a returning
    // magic-link sign-in. For demo simplicity we just record both shapes.
    await writeAudit({
      event: data.user?.email_confirmed_at ? "email_verified" : "magic_link_consumed",
      userId: data.user?.id ?? null,
      email: data.user?.email ?? null,
      ip,
      userAgent,
    });
  }

  const target = new URL(next, url.origin);
  return NextResponse.redirect(target);
}
