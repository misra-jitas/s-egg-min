/**
 * Cookie-based sessions backed by `auth_session` rows in the auth Turso db.
 * Cookie value: `<sessionId>.<hmacSig>` — sessionId is a random 32-byte hex,
 * sig is HMAC-SHA256(sessionId, SESSION_SECRET).
 *
 * Turso row stores `id`, `user_id`, `expires_at`, `created_at`, `ip`.
 *
 * Per CLAUDE.md §9 immutable contracts: requireAdmin throws/redirects;
 * audit writes never bubble; service-role surface is server-only.
 */

// `cookies()`/`headers()` from next/headers already enforce server-only at runtime.
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { authConfig } from "./config";
import { getAuthStore } from "./store-auth";
import type { Row } from "@/lib/store/types";

export type Role = "user" | "admin";

export interface SessionUser {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  disabled_at: string | null;
}

export interface SessionRow {
  id: string;
  user_id: string;
  expires_at: string;
  created_at: string;
  ip: string | null;
}

function getSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("session: SESSION_SECRET is not set");
  return s;
}

function sign(value: string): string {
  return createHmac("sha256", getSecret()).update(value).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

export function newSessionId(): string {
  return randomBytes(32).toString("hex");
}

export function packCookie(sessionId: string): string {
  return `${sessionId}.${sign(sessionId)}`;
}

export function unpackCookie(raw: string | undefined): string | null {
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot < 0) return null;
  const id = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  if (!id || !sig) return null;
  const expected = sign(id);
  return safeEqualHex(sig, expected) ? id : null;
}

function rowToUser(row: Row | null): SessionUser | null {
  if (!row) return null;
  const role = (row["role"] === "admin" ? "admin" : "user") as Role;
  return {
    id: String(row["id"]),
    email: String(row["email"]),
    full_name: row["full_name"] == null ? null : String(row["full_name"]),
    role,
    disabled_at: row["disabled_at"] == null ? null : String(row["disabled_at"]),
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(authConfig.session.cookieName)?.value;
  const id = unpackCookie(raw);
  if (!id) return null;
  const store = getAuthStore();
  const session = (await store.read("auth_session", id)) as SessionRow | null;
  if (!session) return null;
  if (Date.parse(session.expires_at) <= Date.now()) {
    // Best-effort cleanup; never throw from session resolution.
    try {
      await store.delete("auth_session", id, { actor: "system", reason: "session expired" });
    } catch {
      // swallow — failure here would block the request, never fail open auth
      // because the row was never returned to the caller.
    }
    return null;
  }
  const profileRows = await store.list("auth_profile", { where: { id: session.user_id }, limit: 1 });
  const profile = profileRows[0] ?? null;
  const user = rowToUser(profile);
  if (!user) return null;
  if (user.disabled_at) return null;
  return user;
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) {
    redirect("/sign-in?next=" + encodeURIComponent(currentPath()));
  }
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) {
    redirect("/sign-in?next=" + encodeURIComponent(currentPath()));
  }
  if (u.role !== "admin") {
    redirect("/notes?denied=1");
  }
  return u;
}

function currentPath(): string {
  // best-effort path read for redirect-after-sign-in. middleware sets x-pathname.
  try {
    const h = headersSync();
    return h?.get("x-pathname") ?? "/notes";
  } catch {
    return "/notes";
  }
}

// next/headers' `headers()` returned a sync ReadonlyHeaders before Next 15;
// in 15+ it returns a Promise. We try the sync access first via the imported
// fn; if that throws, callers fall back to "/notes".
function headersSync(): Headers | null {
  try {
    const maybe = headers() as unknown;
    if (maybe && typeof (maybe as Headers).get === "function") {
      return maybe as Headers;
    }
    return null;
  } catch {
    return null;
  }
}

export async function createSession(
  userId: string,
  ip: string | null,
): Promise<{ id: string; expiresAt: string }> {
  const store = getAuthStore();
  const id = newSessionId();
  const now = new Date();
  const expires = new Date(now.getTime() + authConfig.session.maxAgeSeconds * 1000);
  await store.insert(
    "auth_session",
    {
      id,
      user_id: userId,
      expires_at: expires.toISOString(),
      created_at: now.toISOString(),
      ip,
    },
    { actor: userId, ip: ip ?? undefined, reason: "sign-in" },
  );
  return { id, expiresAt: expires.toISOString() };
}

export async function destroySession(sessionId: string, actor: string): Promise<void> {
  const store = getAuthStore();
  try {
    await store.delete("auth_session", sessionId, { actor, reason: "sign-out" });
  } catch {
    // already gone is fine
  }
}

export async function setSessionCookie(sessionId: string, expiresAt: string): Promise<void> {
  const jar = await cookies();
  jar.set(authConfig.session.cookieName, packCookie(sessionId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.set(authConfig.session.cookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
}
