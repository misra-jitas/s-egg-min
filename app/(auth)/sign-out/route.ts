/**
 * POST-only sign-out endpoint. CSRF: GET → 405.
 * Per CLAUDE.md §9 immutable contract.
 */

import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "@/lib/auth/config";
import {
  clearSessionCookie,
  destroySession,
  unpackCookie,
} from "@/lib/auth/session";
import { cookies } from "next/headers";

export async function POST(request: NextRequest) {
  const jar = await cookies();
  const raw = jar.get(authConfig.session.cookieName)?.value;
  const id = unpackCookie(raw);
  if (id) {
    await destroySession(id, "self");
  }
  await clearSessionCookie();
  return NextResponse.redirect(new URL(authConfig.redirectAfterSignOut, request.url), {
    status: 303,
  });
}

export async function GET() {
  return new NextResponse("Method Not Allowed", {
    status: 405,
    headers: { Allow: "POST" },
  });
}
