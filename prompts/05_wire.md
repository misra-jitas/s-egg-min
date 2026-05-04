# oven-s — Phase 05 — Wire

## Inputs

- All prior phase outputs.
- `auth-module/middleware.ts` (already vendored at phase 02 — only if
  brief earned auth)

## Outputs

- Project-side `middleware.ts` adjustments (role gating beyond
  auth-module, OR a minimal session-free middleware for public-only
  s-eggs)
- Updated nav + layouts with auth state (if auth vendored)
- `app/error.tsx`, `app/not-found.tsx`, segment-level `error.tsx` where
  useful
- Toaster wired in root layout

## Tasks

1. Record phase start: `date -u +%s > .oven_phase_wire_start`.
2. **If auth vendored**: auth UI is already at `(auth)/sign-in`,
   `sign-up`, `forgot-password`, `reset-password`, `verify-email`,
   `sign-out`, `auth/callback`. Sign-in success → redirect to
   role-appropriate landing page (per `BRIEF.md > Audiences`); add
   project-specific redirect logic if the auth-module's default
   (`?next` param) isn't enough.

   `middleware.ts` already does session refresh + role-aware gating.
   Extend it for project-specific gating if `BRIEF.md` defines
   additional role-restricted paths. Unauthorized → redirect to
   `/sign-in?next=<original>` (uses the auth-module's open-redirect
   protection: `next` must `startsWith("/")` and not `startsWith("//")`).

   **If auth NOT vendored** (public-only s-egg): keep `middleware.ts`
   minimal — Next.js will work without one. If you do add one, it
   must NOT import auth-module helpers (those don't exist in this
   bake).
3. Global toaster (sonner). Wire server-action results: `ok: true` →
   success toast; `ok: false` → error toast with `error.message`.
4. Top-level `error.tsx` and `not-found.tsx`. Per-segment `error.tsx`
   for any route that fetches and could fail.
5. Walk the demo script:
   - If auth vendored: first as a logged-out user — every protected
     step should redirect cleanly to `/sign-in`. Then per role
     (admin / user / staff if applicable) — every role sees only what
     `BRIEF.md` allows.
   - If public-only: just walk it; every page should render with the
     seed data.
6. **If auth vendored** — confirm the auth-module's invariants didn't
   break:
   - Sign-out is POST-only — `curl -i $SITE/sign-out` returns 405.
   - `/auth/callback?next=//evil.example` lands at `/`, not at
     `evil.example`.
7. Fix every dead end, broken link, and missing redirect.
8. Record phase end + duration into `KPIS.pass1.json >
   run.phase_durations.wire_seconds`.

## DoD

- Demo script walks end-to-end without dev tricks.
- (If auth) Every role sees exactly what `BRIEF.md` says they should —
  no more, no less. Sign-out POST-only. Open-redirect probe lands at
  `/`.
- (If public-only) `middleware.ts` does not import non-existent auth
  helpers.
- No browser console errors during a demo walkthrough.
- `pnpm build` clean.

## Commit

`phase: wire — <one-liner>`
