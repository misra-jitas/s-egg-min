/**
 * OAuth / PKCE callback stub. No external auth providers are wired in
 * this bake (BRIEF > no email-based flows). Route exists to keep the
 * 13-route count (per BRIEF > Required routes) and to leave a clean
 * landing for any link sent by a future Pass-2 email integration.
 */

import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = url.searchParams.get("next");
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/sign-in";
  return NextResponse.redirect(new URL(safe, url));
}
