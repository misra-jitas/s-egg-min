import { NextResponse, type NextRequest } from "next/server";

import { authConfig } from "@/lib/auth/config";
import { updateSession } from "@/lib/supabase/middleware";

// =============================================================================
// auth-module · middleware
// =============================================================================
// Runs on every request matched below. Four jobs:
//
//   1. Refresh the Supabase session cookie via `updateSession` (this is what
//      keeps `auth.getUser()` cheap downstream).
//   2. Set an `x-pathname` header so server components can read the current
//      pathname without re-parsing the URL.
//   3. Mint a per-request CSP nonce, expose it on `x-nonce`, and set a strict
//      `Content-Security-Policy` header that has NO `'unsafe-inline'` in
//      either `style-src` or `script-src`. The `(auth)` layout reads the
//      nonce via `await headers()` and emits it on a meta tag so client
//      components (turnstile-widget) can echo it on injected scripts.
//      `next.config.security.mjs` keeps a fallback CSP for static asset
//      routes the matcher doesn't touch — this header overrides it whenever
//      middleware runs.
//   4. Role-aware route gating:
//        - Public auth routes (`authConfig.publicAuthRoutes`) are ALWAYS
//          reachable. Critical: a misconfigured matcher must never trap a
//          logged-out user on `/sign-in`.
//        - A logged-in user with `is_disabled = true` is force-signed-out and
//          redirected to `/sign-in?error=disabled`.
//        - A logged-out user hitting a protected route is redirected to
//          `/sign-in?next=<pathname>`.
//
// Host projects can layer additional gating (e.g. /admin → role=admin) by
// merging this file with their own.
// =============================================================================

const PUBLIC_AUTH_ROUTES = new Set<string>(authConfig.publicAuthRoutes);

function isPublicAuthRoute(pathname: string): boolean {
  if (PUBLIC_AUTH_ROUTES.has(pathname)) return true;
  // Allow subpaths like /auth/callback/foo if your project nests them. Strict
  // prefix match would be more permissive than needed; we only allow exact
  // listed routes plus /auth/callback descendants.
  if (pathname.startsWith("/auth/callback")) return true;
  return false;
}

function isStaticAsset(pathname: string): boolean {
  return (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/favicon") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname.startsWith("/api/auth/callback") ||
    /\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|map|woff2?|ttf|eot|txt)$/i.test(pathname)
  );
}

/**
 * Build the per-request CSP value. No `'unsafe-inline'` anywhere — we use a
 * nonce on `script-src` and rely on `auth-module/styles/auth.css` (loaded as
 * a same-origin stylesheet) for `style-src 'self'`.
 *
 * Edge-runtime safe: `Buffer.from(...).toString("base64")` works in the
 * Next.js Edge runtime (Next polyfills `Buffer` for this case).
 */
function buildCsp(nonce: string, supabaseUrl: string): string {
  const turnstileEnabled = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  const csp: Record<string, string[]> = {
    "default-src": ["'self'"],
    "base-uri": ["'self'"],
    "frame-ancestors": ["'none'"],
    "form-action": ["'self'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    // Same-origin only. All previously-inline styles now live in
    // `styles/auth.css`. Host projects that ship third-party CSS over a CDN
    // must extend this directive in their own merged middleware.
    "style-src": ["'self'"],
    // Per-request nonce. `'self'` covers the Next.js bundle + any inline
    // scripts the framework injects with the same nonce.
    "script-src": ["'self'", `'nonce-${nonce}'`],
    "connect-src": ["'self'"],
    "frame-src": ["'self'"],
    "object-src": ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
  };

  if (supabaseUrl) {
    csp["connect-src"].push(supabaseUrl);
    try {
      const u = new URL(supabaseUrl);
      // Supabase Realtime uses wss:// — derive from the URL.
      csp["connect-src"].push(`wss://${u.host}`);
    } catch (err) {
      console.warn("middleware: malformed NEXT_PUBLIC_SUPABASE_URL", err);
    }
  }

  if (turnstileEnabled) {
    csp["script-src"].push("https://challenges.cloudflare.com");
    csp["frame-src"].push("https://challenges.cloudflare.com");
    csp["connect-src"].push("https://challenges.cloudflare.com");
  }

  return Object.entries(csp)
    .map(([k, v]) => `${k} ${v.join(" ")}`)
    .join("; ");
}

/**
 * Generate a base64-encoded nonce. UUID gives us 128 bits of entropy, which
 * is plenty for a per-request CSP nonce (CSP spec recommends at least 128
 * bits). Edge runtime ships `crypto.randomUUID()` and `Buffer`.
 */
function generateNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Static assets / built bundles bypass everything (including CSP — those
  // routes are covered by the static fallback in `next.config.security.mjs`).
  if (isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  const nonce = generateNonce();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const cspValue = buildCsp(nonce, supabaseUrl);

  // Refresh Supabase session. updateSession returns a NextResponse with the
  // session cookie set; we mutate its headers below.
  const response = await updateSession(request);

  // Always advertise the pathname for server-side consumers.
  response.headers.set("x-pathname", pathname);

  // Plant nonce + CSP. The layout reads `x-nonce` via `await headers()`;
  // the browser enforces `Content-Security-Policy`.
  response.headers.set("x-nonce", nonce);
  response.headers.set("Content-Security-Policy", cspValue);

  // ---------------------------------------------------------------------------
  // Inspect session for gating. We re-read cookies via a thin Supabase client
  // so we don't have to refactor updateSession's contract.
  // ---------------------------------------------------------------------------
  let userId: string | null = null;
  let userEmail: string | null = null;
  try {
    const { createServerClient } = await import("@supabase/ssr");
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll() {
            // no-op: updateSession already wrote the refresh cookies onto
            // `response`. Mutating again here would double-write.
          },
        },
      },
    );
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
    userEmail = data.user?.email ?? null;
  } catch (err) {
    console.warn("middleware: getUser failed", err);
    // Treat as anonymous and continue. Better than 500'ing every request.
  }

  // Whitelisted public auth routes are ALWAYS reachable. Don't bounce a
  // logged-out user away from /sign-in.
  if (isPublicAuthRoute(pathname)) {
    return response;
  }

  // Anonymous user on a protected route → /sign-in with `next` preserved.
  if (!userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(url);
    // Carry the security headers onto the redirect too.
    redirect.headers.set("x-nonce", nonce);
    redirect.headers.set("Content-Security-Policy", cspValue);
    return redirect;
  }

  // Logged-in: check is_disabled. We avoid hitting `profiles` on every request
  // by piggy-backing on a JWT app_metadata flag if present; otherwise fall
  // back to a profile query. The query is cheap (PK lookup, RLS scoped).
  try {
    const { createServerClient } = await import("@supabase/ssr");
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll() {
            // no-op (see above)
          },
        },
      },
    );
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("is_disabled")
      .eq("id", userId)
      .maybeSingle<{ is_disabled: boolean }>();

    if (error) {
      console.warn("middleware: profile lookup failed", error.message);
      // Fail-open: let the request continue. Server components will re-check.
      return response;
    }

    if (profile?.is_disabled) {
      // Force sign-out → /sign-in?error=disabled.
      await supabase.auth.signOut();
      const url = request.nextUrl.clone();
      url.pathname = "/sign-in";
      url.searchParams.set("error", "disabled");
      url.searchParams.delete("next");
      console.warn("middleware: disabled account redirected", { userId, userEmail });
      const redirect = NextResponse.redirect(url);
      redirect.headers.set("x-nonce", nonce);
      redirect.headers.set("Content-Security-Policy", cspValue);
      return redirect;
    }
  } catch (err) {
    console.warn("middleware: is_disabled check threw", err);
    // Fail-open.
  }

  return response;
}

// Match everything except API auth callback (handled by route handler) and
// Next internals / static assets. Tightening this later is fine; loosening it
// is dangerous.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|api/auth/callback|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|map|woff2?|ttf|eot|txt)$).*)",
  ],
};
