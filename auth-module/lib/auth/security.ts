import { headers } from "next/headers";

import { createServiceRoleClient } from "@/lib/supabase/server";

import { authConfig, type AuthEvent } from "./config";

// =============================================================================
// IP / user-agent extraction
// =============================================================================

// Extract a single best-effort client IP from the request headers. We trust
// `x-forwarded-for` because Vercel sets it; if you self-host behind a proxy
// you trust, the same logic applies. If you cannot trust the proxy, return ""
// and rate-limit on email + session only.
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const xff = h.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first && isLikelyIp(first)) return first;
  }
  const real = h.get("x-real-ip");
  if (real && isLikelyIp(real.trim())) return real.trim();
  // Edge cases: dev server / no proxy. Return a stable bucket so the rate
  // limit still works locally.
  return "unknown";
}

export async function getUserAgent(): Promise<string> {
  const h = await headers();
  return (h.get("user-agent") ?? "").slice(0, 500);
}

function isLikelyIp(s: string): boolean {
  // Loose check: digits/colons/dots/letters (IPv4 + IPv6). The DB column is
  // free-form text so we accept anything that doesn't look like an injection.
  return /^[0-9a-fA-F:.\s]+$/.test(s) && s.length <= 64;
}

// =============================================================================
// Rate limit
// =============================================================================

export type RateLimitConfig = { perIpMax?: number; perEmailMax?: number; windowSeconds: number };
export type RateLimitOutcome =
  | { allowed: true }
  | { allowed: false; reason: "ip" | "email" };

// Calls the public.auth_rate_limit_hit() function with both an IP-keyed and
// (when applicable) email-keyed bucket. Both must pass.
export async function checkRateLimit(
  event: AuthEvent | string,
  cfg: RateLimitConfig,
  ctx: { ip: string; email?: string },
): Promise<RateLimitOutcome> {
  const supabase = createServiceRoleClient();

  if (cfg.perIpMax && cfg.perIpMax > 0) {
    const { data, error } = await supabase.rpc("auth_rate_limit_hit", {
      p_key: `${event}:ip:${ctx.ip}`,
      p_max: cfg.perIpMax,
      p_window_seconds: cfg.windowSeconds,
    });
    if (error) {
      console.error("checkRateLimit: rpc failed (ip)", error.message);
      // Fail-open. Better than locking everyone out on DB hiccup.
      return { allowed: true };
    }
    if (data === false) return { allowed: false, reason: "ip" };
  }

  if (cfg.perEmailMax && cfg.perEmailMax > 0 && ctx.email) {
    const { data, error } = await supabase.rpc("auth_rate_limit_hit", {
      p_key: `${event}:email:${ctx.email.toLowerCase()}`,
      p_max: cfg.perEmailMax,
      p_window_seconds: cfg.windowSeconds,
    });
    if (error) {
      console.error("checkRateLimit: rpc failed (email)", error.message);
      return { allowed: true };
    }
    if (data === false) return { allowed: false, reason: "email" };
  }

  return { allowed: true };
}

// =============================================================================
// Audit log
// =============================================================================

export type AuditPayload = {
  event: AuthEvent;
  userId?: string | null;
  email?: string | null;
  ip?: string;
  userAgent?: string;
  meta?: Record<string, unknown>;
};

// Best-effort. Audit failures NEVER bubble up — losing an audit row is worse
// than blocking a sign-in.
export async function writeAudit(payload: AuditPayload): Promise<void> {
  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.from(authConfig.audit.table).insert({
      user_id: payload.userId ?? null,
      email: payload.email ?? null,
      event: payload.event,
      ip: payload.ip ?? null,
      user_agent: payload.userAgent ?? null,
      meta: payload.meta ?? {},
    });
    if (error) {
      console.error("writeAudit: insert failed", { event: payload.event, message: error.message });
    }
  } catch (err) {
    console.error("writeAudit: threw", { event: payload.event, err });
  }
}

// =============================================================================
// Turnstile
// =============================================================================

export type TurnstileOutcome =
  | { ok: true; skipped?: boolean }
  | { ok: false; reason: string };

// Verify a Cloudflare Turnstile token. If the secret is not configured we
// silent-skip (returning ok). This is intentional: it lets a project ship
// without Turnstile and turn it on later by just setting env vars.
export async function verifyTurnstile(
  token: string | undefined | null,
  ip: string,
): Promise<TurnstileOutcome> {
  const secret = process.env[authConfig.turnstile.secretEnv];
  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      // One-shot warning per cold start.
      warnOnce("turnstile-secret-missing", "[auth] Turnstile secret not set; skipping verification");
    }
    return { ok: true, skipped: true };
  }
  if (!token || token.length === 0) {
    return { ok: false, reason: "missing_token" };
  }
  try {
    const body = new URLSearchParams();
    body.set("secret", secret);
    body.set("response", token);
    body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      headers: { "content-type": "application/x-www-form-urlencoded" },
      // 5-second timeout via AbortController to stop a slow Turnstile from
      // hanging the sign-in page.
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) {
      console.warn("verifyTurnstile: HTTP error", res.status);
      return { ok: false, reason: "verify_http_error" };
    }
    const data = (await res.json()) as { success: boolean; "error-codes"?: string[] };
    if (data.success) return { ok: true };
    return { ok: false, reason: (data["error-codes"] ?? []).join(",") || "verify_failed" };
  } catch (err) {
    console.error("verifyTurnstile: threw", err);
    return { ok: false, reason: "verify_threw" };
  }
}

const warned = new Set<string>();
function warnOnce(key: string, msg: string) {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(msg);
}

// =============================================================================
// Honeypot
// =============================================================================

// Returns true if the honeypot was filled (i.e. probably a bot). Caller
// SHOULD log honeypot_triggered to audit and return a generic success-looking
// response so the bot can't tell its submission was rejected.
export function isHoneypotTriggered(value: string | undefined | null): boolean {
  return typeof value === "string" && value.trim().length > 0;
}
