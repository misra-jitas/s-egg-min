/**
 * Lightweight middleware: writes `x-pathname` header so server components can
 * read the current path. Role gating happens server-side in pages
 * (`requireUser`/`requireAdmin`); we don't need to crack the session cookie
 * in middleware since it would require importing `node:crypto` (Edge runtime
 * doesn't ship the same surface).
 */

import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|logo.svg).*)",
  ],
};
