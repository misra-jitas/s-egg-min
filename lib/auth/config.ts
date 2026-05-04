/**
 * Auth configuration. Password rules, rate-limit thresholds, public route
 * whitelist (middleware never gates these), default redirect after sign-in.
 */

export const authConfig = {
  password: {
    minLength: 8,                   // mock UI suggests minlength=8; align here
    minLengthAdmin: 12,             // admin-created passwords get the stricter floor
    requireMixedCase: true,
    requireDigit: true,
  },
  rateLimit: {
    signInPerMinute: 8,
    forgotPasswordPerMinute: 5,
    windowSeconds: 60,
  },
  session: {
    cookieName: "egg_session",
    maxAgeSeconds: 60 * 60 * 24 * 14, // 14 days
  },
  publicAuthRoutes: [
    "/",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/auth/callback",
  ] as readonly string[],
  defaultRedirectAfterSignIn: "/notes",
  redirectAfterSignOut: "/",
} as const;

/**
 * Validate `?next` against same-origin internal redirect targets.
 * Open-redirect protection: must startsWith("/") and !startsWith("//").
 */
export function safeNext(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//")) return fallback;
  return raw;
}
