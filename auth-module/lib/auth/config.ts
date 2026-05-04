// Centralized auth tunables. Override per-project by editing this file
// (preferred) or by reading from env at module load.
//
// Rate-limit defaults are deliberately liberal so a tester can't lock
// themselves out during development. Tighten for production.

export const authConfig = {
  password: {
    minLength: 12,
    maxLength: 128,
    requireUppercase: true,
    requireLowercase: true,
    requireDigit: true,
  },

  // Sliding-window token bucket. Each call to a server action checks both an
  // ip-keyed and (when applicable) email-keyed bucket. The lower of the two
  // wins.
  rateLimit: {
    signIn:         { perIpMax: 10, perEmailMax: 5,  windowSeconds: 900 },   // 15 min
    signUp:         { perIpMax: 5,  perEmailMax: 3,  windowSeconds: 3600 },  // 1 hr
    forgotPassword: { perIpMax: 5,  perEmailMax: 3,  windowSeconds: 3600 },
    magicLink:      { perIpMax: 5,  perEmailMax: 3,  windowSeconds: 900 },
    verifyResend:   { perIpMax: 5,  perEmailMax: 3,  windowSeconds: 3600 },
  },

  emailVerification: {
    // Must mirror supabase/config.toml > [auth.email] enable_confirmations.
    required: true,
    redirectTo: "/verify-email",
  },

  // Where to land after a successful sign-in if no `next` was provided.
  defaultRedirectAfterSignIn: "/",

  // Routes that must be reachable without a session. Middleware whitelists
  // these explicitly so a misconfigured matcher cannot trap a logged-out user
  // on /sign-in.
  publicAuthRoutes: [
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/auth/callback",
  ],

  turnstile: {
    // If either env var is missing, verification is skipped silently.
    siteKeyEnv: "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    secretEnv: "TURNSTILE_SECRET_KEY",
    // Pages where Turnstile is rendered (UI). Server-side verification still
    // runs whenever a token is present.
    enabledOn: ["sign-up", "forgot-password", "magic-link"] as const,
  },

  audit: {
    // Best-effort. Audit failures never block the user-facing action.
    table: "auth_audit_log",
  },
} as const;

export type AuthEvent =
  | "sign_in_success"
  | "sign_in_failed"
  | "sign_up_initiated"
  | "sign_up_completed"
  | "magic_link_requested"
  | "magic_link_consumed"
  | "password_reset_requested"
  | "password_reset_completed"
  | "password_changed"
  | "email_verified"
  | "sign_out"
  | "role_changed"
  | "account_disabled"
  | "account_enabled"
  | "rate_limited"
  | "turnstile_failed"
  | "honeypot_triggered";
