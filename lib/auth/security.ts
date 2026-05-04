/**
 * Auth security primitives. Per CLAUDE.md §9 immutable contracts:
 *   - rate-limit fails open (logs + allows the request on RPC error)
 *   - honeypot returns success-shaped result to bots
 *   - Turnstile silent-skip if env unset
 */

// `headers()` from next/headers already enforces server-only at runtime.
import { headers } from "next/headers";
import { authConfig } from "./config";
import { getAuthStore } from "./store-auth";
import type { Row } from "@/lib/store/types";

export async function getClientIp(): Promise<string | null> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return h.get("x-real-ip") ?? null;
}

export async function getUserAgent(): Promise<string | null> {
  const h = await headers();
  return h.get("user-agent");
}

/**
 * Sliding-window rate limiter. One row per (key) where key = `${action}:${ip}`.
 * Window is `authConfig.rateLimit.windowSeconds` long.
 *
 * Fails open: on any DB error, returns `{ allowed: true, remaining: -1 }`.
 */
export async function checkRateLimit(
  action: "sign-in" | "forgot-password",
  ip: string | null,
): Promise<{ allowed: boolean; remaining: number }> {
  const limit =
    action === "sign-in"
      ? authConfig.rateLimit.signInPerMinute
      : authConfig.rateLimit.forgotPasswordPerMinute;
  const key = `${action}:${ip ?? "unknown"}`;
  try {
    const store = getAuthStore();
    const rows = (await store.list("auth_rate_limit", { where: { key }, limit: 1 })) as Row[];
    const now = new Date();
    const cutoff = new Date(now.getTime() - authConfig.rateLimit.windowSeconds * 1000);
    const existing = rows[0];
    if (!existing) {
      await store.insert(
        "auth_rate_limit",
        {
          id: crypto.randomUUID(),
          key,
          count: 1,
          window_started_at: now.toISOString(),
        },
        { actor: "system", ip: ip ?? undefined, reason: "rate-limit init" },
      );
      return { allowed: true, remaining: limit - 1 };
    }
    const startedAt = String(existing["window_started_at"] ?? "");
    const startedAtMs = Date.parse(startedAt);
    if (Number.isNaN(startedAtMs) || startedAtMs < cutoff.getTime()) {
      // Window expired — reset.
      await store.update(
        "auth_rate_limit",
        String(existing["id"]),
        { count: 1, window_started_at: now.toISOString() },
        { actor: "system", ip: ip ?? undefined, reason: "rate-limit reset" },
      );
      return { allowed: true, remaining: limit - 1 };
    }
    const count = Number(existing["count"] ?? 0);
    if (count >= limit) {
      return { allowed: false, remaining: 0 };
    }
    await store.update(
      "auth_rate_limit",
      String(existing["id"]),
      { count: count + 1 },
      { actor: "system", ip: ip ?? undefined, reason: "rate-limit hit" },
    );
    return { allowed: true, remaining: limit - count - 1 };
  } catch (err) {
    // Fail open. Log so operator can see DB outages.
    console.error("rate-limit: failing open due to error:", err);
    return { allowed: true, remaining: -1 };
  }
}

/** Returns true if a hidden honeypot field was filled by a bot. */
export function isHoneypotTriggered(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Cloudflare Turnstile verification. Silent skip if env unset.
 * 5s timeout via AbortController per immutable contract.
 */
export async function verifyTurnstile(token: string | null | undefined, ip: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // silent-skip
  if (!token) return false;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 5000);
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.append("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: ctl.signal,
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}
