import { headers } from "next/headers";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

// =============================================================================
// auth-module · (auth) layout
// =============================================================================
// Reads the per-request CSP nonce that `middleware.ts` plants on the
// `x-nonce` response header and emits it on a `<meta name="x-nonce">` tag so
// client components (e.g. `turnstile-widget.tsx`) can echo it on any
// dynamically-injected <script> they own.
//
// If the host project adds inline <Script> tags here, pass `nonce={nonce}`
// to them — they MUST carry the nonce or the browser will block them under
// the strict CSP. Example:
//
//   import Script from "next/script";
//   <Script id="my-inline" nonce={nonce}>{`/* ... */`}</Script>
//
// Visual layout uses class names from `styles/auth.css` (imported once at
// the host's root layout, NOT here, so the host controls bundling).
// =============================================================================

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <div className="auth-layout">
      {/* Expose nonce to client components that need to inject scripts. */}
      {nonce ? <meta name="x-nonce" content={nonce} /> : null}
      <div className="auth-card">{children}</div>
    </div>
  );
}
