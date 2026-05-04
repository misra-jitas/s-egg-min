# auth-module — vendored from ../oven/auth-module/

> The canonical source of truth for `auth-module/` lives at
> `../../oven/auth-module/`. This folder is a **vendored mirror** that
> ships inside the oven-s template so `gh repo create --template
> oven-s` lands a project root with `auth-module/` already present —
> ready for phase 02 to consume IF `BRIEF.md > Audiences / roles`
> earns it.

## How vendoring works

The bootstrap script (`../scripts/new-s-egg.sh`) calls
`../scripts/sync-auth-module.sh` to mirror
`../oven/auth-module/` → `./auth-module/` immediately before pushing
the new project repo. So at egg-creation time the bytes are identical
to whatever lives in `oven/auth-module/`.

Inside an existing template clone, you can refresh manually:

```bash
cd appbake/oven-s
./scripts/sync-auth-module.sh
```

The sync is idempotent and uses `rsync --delete` so removed files in
the canonical source disappear here too.

## Why mirror, not symlink

- `gh repo create --template` expects literal files; symlinks aren't
  reliably preserved across template materialization.
- A vendored mirror lets the template be cloned into environments that
  don't have the parent `appbake/` repo (e.g. for one-off
  consultancies that ship only the s-template).
- The sync script enforces a single source of truth; drift is caught
  by `diff -r` before each bake.

## When phase 02 consumes this folder

`prompts/02_infra.md > task 8` reads `BRIEF.md > Audiences / roles`.
If anything other than `public` appears, the phase:

1. Copies the relevant subfolders into the host project
   (`lib/auth/`, `app/(auth)/**`, `app/auth/callback/`,
   `components/auth/`, `styles/auth.css`, `middleware.ts`,
   `next.config.security.mjs`).
2. Translates the auth-module's Supabase migrations into adapter
   migration steps for a **separate auth-only Turso db** (env:
   `AUTH_TURSO_DATABASE_URL` + `AUTH_TURSO_AUTH_TOKEN`). Sheets and
   jsonrepo are NOT safe for password hashes — auth always lives in
   Turso even when the main store is something else.
3. Seeds the demo admin + demo user via `auth_create_demo_user`
   (deterministic creds: `admin@demo.example` / `demo1234` and
   `user@demo.example` / `demo1234`).
4. Removes this `auth-module/` folder from the host project so the
   bake artifact doesn't ship the staging copy.

For public-only s-eggs, this folder stays untouched on disk during the
bake and gets cleaned up by polish (or simply ignored — it's already
in `.gitignore` once consumed).

## Inventory (cross-reference)

The canonical `auth-module/README.md` documents the full inventory:

- 3 SQL migrations (schema, triggers, policies)
- `lib/auth/*` — zod helpers, session helpers, security helpers
- `app/(auth)/**` — sign-in, sign-up, forgot/reset password, verify
  email, sign-out, callback
- `components/auth/*` — forms, honeypot, Turnstile widget
- `middleware.ts` — session refresh, role gating, disabled-account
  force-signout
- `next.config.security.mjs` — HSTS, CSP, etc.

Read `../../oven/auth-module/README.md` for the immutable contracts
list.

## What NOT to do

- **Do not edit files in this folder directly.** Any edit will be
  blown away the next time `sync-auth-module.sh` runs. Edit the
  canonical source at `../../oven/auth-module/` and re-sync.
- **Do not commit per-project forks.** If a project legitimately needs
  to diverge from auth-module, the change goes through the canonical
  source (and a CHANGELOG bump for both `oven` and `oven-s`).
- **Do not add files here that aren't in the canonical source.** They
  will be deleted by the next sync.
