# RESUME — auth-module build

## Where we are

Hardened, drop-in `auth-module/` for the appbake template. Goal: small-business
app builder with windshield-level auth security. Companion deliverable: v0.4
hosted-Supabase parity in the polish phase (lives in the template, NOT here).

## Done

- [x] **SQL** — 3 migrations under `supabase/migrations/`:
  - `auth_010_schema.sql` — extensions, enums (`user_role`, `auth_event`),
    tables (`profiles`, `auth_audit_log`, `auth_rate_limit`), helpers
    (`is_admin()`, `is_staff_or_admin()`, `current_role()`,
    `auth_rate_limit_hit()`), `tg_touch_updated_at()`.
  - `auth_020_triggers.sql` — `handle_new_auth_user` (fault-tolerant; emits
    pg_notify on error, never raises), `handle_auth_user_email_change`,
    `tg_profiles_prevent_escalation`, `auth_create_demo_user(email, pw, role,
    full_name)` — pre-verified seed helper (`email_confirmed_at = now()`).
  - `auth_030_policies.sql` — RLS via `is_admin()` SECURITY DEFINER (no
    profiles-on-profiles recursion). Column grants restrict `authenticated`
    to UPDATE only `full_name`. audit/rate_limit are admin-read,
    service-role-write.
- [x] **lib/auth/** — primitives:
  - `result.ts` — `ActionResult<T>`, `ok`, `fail`.
  - `config.ts` — `authConfig` (password rules, rate-limit thresholds,
    Turnstile env names, `publicAuthRoutes`, `defaultRedirectAfterSignIn`).
  - `schemas.ts` — zod schemas: signIn, signUp, forgotPassword,
    resetPassword, magicLink, resendVerification. 12-char min, mixed-case +
    digit, weak-list reject, password ≠ email, honeypot field `hp`,
    Turnstile field `turnstile`.
  - `copy.ts` — `authCopy` (English defaults; per-project override via
    `lib/copy.ts` or `messages/<lang>.json`). Generic non-enumerable error
    strings.
  - `session.ts` — `getSessionUser`, `requireUser`, `requireStaffOrAdmin`,
    `requireAdmin`. Reads `profiles` (id, email, full_name, role,
    is_disabled). Imports from `@/lib/supabase/server`.
  - `security.ts` — `getClientIp`, `getUserAgent`, `checkRateLimit`
    (calls `auth_rate_limit_hit` RPC via service role; fail-open on RPC
    error), `writeAudit` (best-effort, never throws), `verifyTurnstile`
    (silent-skip if secret not set; 5s timeout via AbortController),
    `isHoneypotTriggered`.
  - `zod-helpers.ts` — `zodToActionError`, `formDataToObject`.
- [x] **app/(auth)/** + **app/auth/callback/** — pages, per-route actions,
  `loading.tsx`, `error.tsx`. Routes:
  - `/sign-in` — page + `signInAction` + `magicLinkAction` (both in same
    `actions.ts`).
  - `/sign-up` — page + `signUpAction`.
  - `/forgot-password` — page + `forgotPasswordAction` (always returns
    generic "if account exists" message).
  - `/reset-password` — page + `resetPasswordAction` (relies on Supabase
    recovery session; signs out after update to force fresh sign-in).
  - `/verify-email` — page + `resendVerificationAction`.
  - `/sign-out` — POST-only route handler (rejects GET → 405).
  - `/auth/callback` — GET handler for Supabase PKCE / email-link / magic
    code exchange, with audit logging.
  - Shared `app/(auth)/layout.tsx`.
- [x] **components/auth/** — forms (token-driven inline styles via
  `var(--surface)`, `var(--border)`, `var(--radius)`):
  - `honeypot.tsx` — visually hidden, `aria-hidden`, `tabIndex={-1}`,
    name `hp`. Server component, zero client cost.
  - `turnstile-widget.tsx` — client component; loads
    `https://challenges.cloudflare.com/turnstile/v0/api.js` once per page,
    renders into a div, writes token to hidden input named `turnstile`.
    Silent no-op (renders nothing) if `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is
    unset.
  - `sign-in-form.tsx` — `useActionState(signInAction)` for password sign-in
    + `useActionState(magicLinkAction)` for magic-link toggle. Links to
    `/forgot-password` and `/sign-up`. No Turnstile on password sign-in;
    Turnstile on magic-link.
  - `sign-up-form.tsx` — full name, email, password, confirm. Honeypot +
    Turnstile. Renders success state after submit (does NOT redirect — user
    must click verification link).
  - `forgot-password-form.tsx` — email only. Honeypot + Turnstile. Renders
    generic success state after submit (always — never reveals whether the
    account exists).
  - `reset-password-form.tsx` — password + confirm. After success redirects
    to `/sign-in`. The action signs the user out so the redirect re-prompts.
  - `verify-email-panel.tsx` — message + email display + resend form
    (calls `resendVerificationAction`). Honeypot, no Turnstile.
- [x] **middleware.ts** — refreshes session via `updateSession`, sets
  `x-pathname` header, role-aware route gating. Whitelists
  `authConfig.publicAuthRoutes` explicitly so a logged-out user is NEVER
  redirected away from `/sign-in`. Disabled accounts (`is_disabled`) →
  force sign-out + redirect to `/sign-in?error=disabled`. `config.matcher`
  excludes `/_next/`, `/api/auth/callback`, and static assets.
- [x] **next.config.security.mjs** — exports `securityHeaders()`. HSTS
  preload, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, minimal
  `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, CSP that
  allows self + Supabase URL (incl. `wss://` for Realtime) + Turnstile when
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set. Top-of-file comment documents
  merge pattern for `next.config.ts`.
- [x] **README.md** — covers (1) what ships, (2) integration steps,
  (3) demo-seed pattern, (4) required + optional env, (5) Supabase
  `config.toml` settings, (6) break-glass SQL, (7) security checklist.
- [x] **.env.example** — every required + optional env var with empty
  values + a one-line comment per var.

## Remaining (template-level, NOT in auth-module)

These live in the parent template (`overnightapp/` or whatever the appbake
oven equivalent is called), not in `auth-module/`:

- [ ] **Task #7 — v0.4 hosted Supabase parity**:
  - Update `prompts/06_polish.md` — add a hosted-parity task between seed
    and deploy:
    1. Detect `NEXT_PUBLIC_SUPABASE_URL` is hosted (≠ `127.0.0.1:54321`).
    2. If hosted: ensure `supabase login`; `supabase link --project-ref <ref>`;
       `supabase db push`.
    3. Apply `supabase/seed.sql` against hosted via
       `psql "$DB_POOLER_URL" -f supabase/seed.sql` (or compose seed snippet
       using `auth_create_demo_user` and run via Studio SQL Editor manually,
       logging a BLOCKER).
    4. Verify by curling `POST $URL/auth/v1/token?grant_type=password` with
       seed creds and asserting an `access_token` is returned.
  - Add `scripts/sync-to-hosted.sh` — wraps link/push/seed/verify in one
    command.
  - Update template `CLAUDE.md` — bump version, add "Hosted-Supabase parity"
    section pointing to `06_polish.md`.
  - Update template `CHANGELOG.md` — new version entry. Move bullets from
    `PENDING.md` (hosted-parity + auth-module).
  - Update template `PENDING.md` — strike completed bullets.
  - Update parent `INDEX.md` — note convention version bump.

## Design contracts (immutable — don't redecide)

- **Demo users are pre-verified at DB level** via `auth_create_demo_user`.
  Real signups go through email verification.
- **Generic error messages** everywhere. Never reveal whether an email
  exists. Forgot-password ALWAYS returns success-shaped result.
- **Honeypot returns success-shaped result** to bots; only the audit log
  records the attempt.
- **Turnstile silent-skips** if secret env unset (so the project ships
  fine without Turnstile, can flip on later).
- **Rate limit fails open** on RPC errors (better than locking everyone
  out on DB hiccup). Logs to `console.error`.
- **Audit writes never throw** (best-effort).
- **`is_admin()` SECURITY DEFINER** is the ONLY admin check inside RLS
  policies. Inline `EXISTS (... FROM profiles)` is banned (recursion bug).
- **Profile-creation trigger MUST NOT raise** — wraps insert in
  `EXCEPTION WHEN OTHERS` and emits `pg_notify` instead.
- **Sign-out is POST-only** (CSRF). GET → 405.
- **`/auth/callback` exchanges PKCE codes** server-side, redirects to
  `next` (validated to start with `/` and not `//`).
- **Open-redirect protection**: `next` params validated `startsWith("/")`
  and `!startsWith("//")` everywhere (sign-in page, sign-in action,
  callback, magic-link).
- **Service-role client only used server-side** for: rate-limit RPC,
  audit-log INSERT.

## File inventory

```
auth-module/
  supabase/migrations/
    auth_010_schema.sql                 ✅
    auth_020_triggers.sql               ✅
    auth_030_policies.sql               ✅
  lib/auth/
    result.ts                           ✅
    config.ts                           ✅
    schemas.ts                          ✅
    copy.ts                             ✅
    session.ts                          ✅
    security.ts                         ✅
    zod-helpers.ts                      ✅
  app/(auth)/
    layout.tsx                          ✅
    sign-in/                            ✅ (page, actions w/ magic-link, loading, error)
    sign-up/                            ✅ (page, actions, loading, error)
    forgot-password/                    ✅ (page, actions, loading, error)
    reset-password/                     ✅ (page, actions, loading, error)
    verify-email/                       ✅ (page, actions, loading, error)
    sign-out/route.ts                   ✅
  app/auth/callback/route.ts            ✅
  components/auth/
    honeypot.tsx                        ✅
    turnstile-widget.tsx                ✅
    sign-in-form.tsx                    ✅
    sign-up-form.tsx                    ✅
    forgot-password-form.tsx            ✅
    reset-password-form.tsx             ✅
    verify-email-panel.tsx              ✅
  middleware.ts                         ✅
  next.config.security.mjs              ✅
  README.md                             ✅
  .env.example                          ✅
```

(Template-level v0.4 polish work is separate and tracked in the parent
template repo, not here.)

## Project assumptions (must hold in the host project)

- `@/lib/supabase/server` exports `createClient()` and
  `createServiceRoleClient()` (matches the convention's existing
  `lib/supabase/server.ts` pattern).
- `@/lib/supabase/middleware` exports `updateSession(request)` returning a
  `NextResponse` with refreshed session cookies (standard `@supabase/ssr`
  shape).
- `@/lib/supabase/types` exports a `Database` type (typed Supabase
  client). If the project doesn't generate types, `session.ts` will fall
  back to `unknown` — but the `Database` import at the bottom of
  `session.ts` will need to be commented out.
- pgcrypto is available in `extensions` schema (Supabase default).
- Supabase Auth uses new-format keys (`sb_publishable_…`, `sb_secret_…`).

## 2026-05-01 — CSP hardening pass (done)

- [x] **`'unsafe-inline'` removed** from `style-src` and `script-src`. Both
  the per-request CSP (`middleware.ts`) and the static fallback
  (`next.config.security.mjs`) now ship without it.
- [x] **All inline `style={{...}}` lifted** into a single token-driven
  stylesheet at `auth-module/styles/auth.css`. Class prefix `auth-` (e.g.
  `.auth-form`, `.auth-input`, `.auth-button-primary`, `.auth-honeypot`,
  `.auth-turnstile`). Every CSS variable (`var(--surface)`, `var(--border)`,
  `var(--radius)`, `var(--accent)`, `var(--accent-ink)`, `var(--ink)`,
  `var(--ink-dim)`, `var(--danger)`, `var(--danger-bg)`, `var(--success)`,
  `var(--success-bg)`, `var(--surface-muted)`, `var(--shadow-card)`)
  preserved. Host project must `import "@/styles/auth.css"` once at the
  root layout — documented in `README.md > Integration`.
- [x] **Per-request nonce** in `middleware.ts`. On every matched request:
  generates `Buffer.from(crypto.randomUUID()).toString("base64")`, sets
  `x-nonce` header, and writes `Content-Security-Policy:` with
  `script-src 'self' 'nonce-…'` (plus `https://challenges.cloudflare.com`
  when Turnstile enabled) and `style-src 'self'`. Carries the headers onto
  redirects (sign-in bounce, disabled lockout) too.
- [x] **`app/(auth)/layout.tsx`** reads nonce via `await headers()`
  (Next 15 `headers()` is async) and emits `<meta name="x-nonce">` so
  client components can pick it up.
- [x] **`turnstile-widget.tsx`** reads the nonce from
  `<meta name="x-nonce">` and stamps it on the injected `<script>` (both
  `s.nonce =` property and `setAttribute("nonce", …)` for compatibility).
- [x] All 7 form components (`sign-in`, `sign-up`, `forgot-password`,
  `reset-password`, `verify-email`, `honeypot`, `turnstile-widget`) +
  `(auth)/layout.tsx` migrated to `className="auth-…"`. No `style={{...}}`
  remains in any of them.
- [x] **`next.config.security.mjs`** is now a fallback for unmatched
  static routes only. `'unsafe-inline'` removed; top-of-file comment
  documents that the real CSP comes from middleware.
- [x] **README.md** updated: Integration adds the `cp styles/auth.css` step
  + the `import "@/styles/auth.css"` step, plus a new "CSP / nonce pattern"
  subsection. Security checklist gains three new items (no `'unsafe-inline'`,
  nonce rotates per request, stylesheet imported in root layout).
- [x] No place required keeping `'unsafe-inline'`. The nonce can be plumbed
  cleanly server-side; for client components we route through the
  `<meta name="x-nonce">` tag (Next's `<Script>` doesn't compose with
  `"use client"` for runtime-conditional injection).

## 2026-05-01 — auth-module nested under oven/

- [x] **Folder relocated** from `appbake/auth-module/` to
  `appbake/oven/auth-module/`. The oven template now carries the auth
  module directly so `gh repo create --template oven-template` lands a
  project root that contains `auth-module/` alongside `prompts/`,
  `BRIEF.md`, `ui/`, `assets/`, etc.
- [x] **Phase 02 of the bake consumes the folder.** All `cp` invocations
  in `prompts/pass1/02_infra.md` now run from the project root (e.g.
  `cp -R auth-module/lib/auth lib/`); the final step is
  `rm -rf auth-module` so the staging folder doesn't ship in the bake's
  artifacts. See README.md > Integration for the full sequence.
- [x] **Originals at `appbake/auth-module/`** remain on disk as one-line
  redirect stubs pointing at the new path under `oven/auth-module/`. The
  stubs exist because the file-delete primitive was unavailable during
  the move; treat them as deleted for all editorial purposes — the
  source of truth is now `oven/auth-module/`.
- [x] **Docs aligned**: top-level `appbake/README.md` file map updated;
  `oven/README.md` file map updated; `oven/CLAUDE.md` continues to
  reference `auth-module/` (now resolved relative to the oven template
  root); `docs/CHANGELOG.md` records the relocation under the oven-1.0
  entry.
