"use client";

import { useEffect, useId, useRef, useState } from "react";

// Cloudflare Turnstile widget. Loads the Turnstile script once per page,
// renders the widget into a div, and writes the token into a hidden input
// named `turnstile` (matching the zod schemas).
//
// Silent no-op contract: if `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is not set, the
// component renders nothing (and the form still submits — the server-side
// `verifyTurnstile` also silent-skips when the secret env is missing).
//
// CSP note: under the strict CSP set by `middleware.ts`, every <script> must
// either come from `script-src 'self'`, an explicit allow-list host (we keep
// `https://challenges.cloudflare.com`), or carry the per-request nonce.
// Because this is a client component (Next's `<Script>` component is geared
// at the server tree), we DOM-inject the script and stamp `nonce=` on it,
// reading the value from the `<meta name="x-nonce">` tag that
// `app/(auth)/layout.tsx` emits. If the meta is absent we still inject the
// script — the Cloudflare host is on the `script-src` allow-list so it'll
// load — but the nonce keeps us safe if the layout ever tightens the CSP.

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: string | HTMLElement,
        opts: {
          sitekey: string;
          callback?: (token: string) => void;
          "error-callback"?: () => void;
          "expired-callback"?: () => void;
          theme?: "auto" | "light" | "dark";
          appearance?: "always" | "interaction-only" | "execute";
        },
      ) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
    onloadTurnstileCallback?: () => void;
  }
}

const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onloadTurnstileCallback&render=explicit";

let scriptInjected = false;
const readyCallbacks: Array<() => void> = [];
let turnstileReady = false;

function readNonce(): string | null {
  try {
    const meta = document.querySelector('meta[name="x-nonce"]');
    if (!meta) return null;
    const value = meta.getAttribute("content");
    return value && value.length > 0 ? value : null;
  } catch (err) {
    console.warn("turnstile: nonce lookup failed", err);
    return null;
  }
}

function ensureScriptLoaded(): Promise<void> {
  return new Promise((resolve) => {
    if (turnstileReady) {
      resolve();
      return;
    }
    readyCallbacks.push(resolve);
    if (scriptInjected) return;
    scriptInjected = true;

    if (!window.onloadTurnstileCallback) {
      window.onloadTurnstileCallback = () => {
        turnstileReady = true;
        const queued = readyCallbacks.splice(0, readyCallbacks.length);
        for (const cb of queued) cb();
      };
    }

    try {
      const s = document.createElement("script");
      s.src = SCRIPT_SRC;
      s.async = true;
      s.defer = true;
      const nonce = readNonce();
      if (nonce) {
        // Both the property and the attribute — some browsers / CSP impls
        // honor only one or the other.
        s.nonce = nonce;
        s.setAttribute("nonce", nonce);
      }
      s.onerror = () => {
        console.warn("turnstile: script failed to load");
      };
      document.head.appendChild(s);
    } catch (err) {
      console.warn("turnstile: script injection threw", err);
      scriptInjected = false; // allow a retry on next mount
    }
  });
}

export function TurnstileWidget() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [token, setToken] = useState<string>("");
  const inputId = useId();

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;

    ensureScriptLoaded()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        try {
          widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            callback: (t: string) => setToken(t),
            "error-callback": () => setToken(""),
            "expired-callback": () => setToken(""),
            theme: "auto",
          });
        } catch (err) {
          console.warn("turnstile: render failed", err);
        }
      })
      .catch((err: unknown) => {
        console.warn("turnstile: ensureScriptLoaded threw", err);
      });

    return () => {
      cancelled = true;
      try {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
        }
      } catch (err) {
        // best-effort cleanup
        console.warn("turnstile: remove threw", err);
      }
    };
  }, [siteKey]);

  // Silent no-op — render absolutely nothing if site key is unset. The hidden
  // input is also omitted; the schema treats `turnstile` as optional.
  if (!siteKey) return null;

  return (
    <div className="auth-turnstile">
      <div ref={containerRef} aria-label="Security check" />
      <input
        id={inputId}
        type="hidden"
        name="turnstile"
        value={token}
        readOnly
      />
    </div>
  );
}
