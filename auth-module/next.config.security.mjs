// =============================================================================
// auth-module · next.config.security.mjs
// =============================================================================
// Security headers shipped with the auth module.
//
// **CSP NOTE — read first.**
// The *real*, per-request Content-Security-Policy is set by
// `auth-module/middleware.ts`. That middleware mints a fresh nonce on every
// request, plants it on `x-nonce`, and writes a strict CSP that has NO
// `'unsafe-inline'` in `script-src` or `style-src`. The static CSP returned
// here is a SAFETY NET for routes the middleware matcher doesn't run on —
// chiefly `_next/static`, `_next/image`, and asset routes. Keep it tight
// (still no `'unsafe-inline'`) so the fallback can't loosen the posture.
//
// Merge into your project's `next.config.ts` like this:
//
//   import type { NextConfig } from "next";
//   import { securityHeaders } from "./auth-module/next.config.security.mjs";
//   // (or, after `cp` integration: `from "./next.config.security.mjs"`)
//
//   const nextConfig: NextConfig = {
//     async headers() {
//       return [
//         { source: "/(.*)", headers: securityHeaders() },
//         // ...your other route-specific headers
//       ];
//     },
//     // ...rest of your config
//   };
//   export default nextConfig;
//
// You can also append to existing headers blocks:
//
//   async headers() {
//     const base = await existingHeaders();
//     return [...base, { source: "/(.*)", headers: securityHeaders() }];
//   }
//
// ---------------------------------------------------------------------------
// What ships:
//   - HSTS preload (2 years, includeSubDomains, preload)
//   - X-Frame-Options: DENY  (clickjacking)
//   - X-Content-Type-Options: nosniff
//   - Referrer-Policy: strict-origin-when-cross-origin
//   - Permissions-Policy: camera=(), microphone=(), geolocation=()
//   - Cross-Origin-Opener-Policy: same-origin
//   - Content-Security-Policy: self + Supabase + (optional) Turnstile.
//     NO `'unsafe-inline'`. The middleware overrides this with a per-request
//     nonced CSP for matched routes; this fallback is for static assets only.
//
// CSP is INTENTIONALLY conservative — adjust `script-src`/`connect-src` for
// your hosted analytics, fonts, etc. Keep `frame-ancestors 'none'` unless you
// know you need to be embedded.
// =============================================================================

/**
 * @returns {Array<{ key: string, value: string }>}
 */
export function securityHeaders() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const turnstileEnabled = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  // CSP is built from a small, readable directive map and joined at the end.
  // No `'unsafe-inline'` in `style-src` or `script-src`. The runtime CSP set
  // by `middleware.ts` adds a per-request nonce on top of this baseline.
  /** @type {Record<string, string[]>} */
  const csp = {
    "default-src": ["'self'"],
    "base-uri": ["'self'"],
    "frame-ancestors": ["'none'"],
    "form-action": ["'self'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "style-src": ["'self'"],
    "script-src": ["'self'"],
    "connect-src": ["'self'"],
    "frame-src": ["'self'"],
    "object-src": ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
  };

  if (supabaseUrl) {
    csp["connect-src"].push(supabaseUrl);
    // Supabase Realtime uses wss:// — derive from the URL.
    try {
      const u = new URL(supabaseUrl);
      csp["connect-src"].push(`wss://${u.host}`);
    } catch {
      // ignore malformed URL — env will fail elsewhere if it's truly broken.
    }
  }

  if (turnstileEnabled) {
    csp["script-src"].push("https://challenges.cloudflare.com");
    csp["frame-src"].push("https://challenges.cloudflare.com");
    csp["connect-src"].push("https://challenges.cloudflare.com");
  }

  const cspString = Object.entries(csp)
    .map(([k, v]) => `${k} ${v.join(" ")}`)
    .join("; ");

  return [
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Content-Security-Policy", value: cspString },
  ];
}

// Default export for projects that prefer ESM default-import ergonomics.
export default { securityHeaders };
