# PLAN — s-egg-min Pass 1 (oven-s-1.0.6)

> Convention: oven-s-1.0.6 · Pass: 1 · Temperature: mvp
> Inputs: BRIEF.md (what), ui/ (how it looks), assets/ (binary), demo-data.json (seed).
> Output of this phase: this file. Subsequent phases consume it.

## 1. Brief at a glance

- **Repo**: `https://github.com/misra-jitas/s-egg-min.git`
- **One-liner**: minimum hatchable egg — 1 entity (`note`), 2 roles (admin/user),
  vendored auth, admin-driven user management.
- **Audiences**: anon, user, admin → **3 roles ⇒ auth-module vendored.**
- **Privacy**: hybrid (public landing + sign-in; private notes; admin-only `/admin/users`).
- **Persistence**: **turso** (default). Side auth db on a separate Turso instance.
- **UI Language**: English only.
- **Out of scope**: pagination, multi-language, file uploads, email confirmation flows,
  rich text, Pass 2.

## 2. Persistence

`lib/store/config.ts > backend = "turso"`. Two Turso databases:

| db | env vars | content |
|---|---|---|
| `s-egg-min-data` | `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | `note`, audit log |
| `s-egg-min-auth` | `AUTH_TURSO_DATABASE_URL`, `AUTH_TURSO_AUTH_TOKEN` | `auth_profile`, `auth_session`, `auth_rate_limit`, auth audit |

Sheets/jsonrepo are not safe for password hashes — auth always lives in Turso
(per CLAUDE.md §3, even when main store is sheets/jsonrepo). Same rule applies
trivially here: both stores are Turso.

`SESSION_SECRET` (HMAC for signed session cookies) is the third secret;
`openssl rand -hex 32` at provision time.

## 3. Schema sketch

### Main db (`s-egg-min-data`) — translated to `OvenStore.migrate()` create_table steps

```ts
{
  version: "001_init",
  steps: [
    { kind: "create_table", name: "note", columns: [
      { name: "id",         type: "text",      primary: true,  nullable: false },
      { name: "title",      type: "text",      nullable: false },
      { name: "body",       type: "text",      nullable: false },
      { name: "author_id",  type: "text",      nullable: false },
      { name: "created_at", type: "timestamp", nullable: false },
      { name: "updated_at", type: "timestamp", nullable: false },
    ]},
    // audit_YYYY_MM is auto-created by the adapter; no manual step.
  ],
}
```

### Auth db (`s-egg-min-auth`) — translated from auth-module/supabase/migrations/* into Turso-native programmatic migrate steps

Per BRIEF.md > Lessons baked in #6: do NOT copy the Supabase SQL verbatim.
Translate to `OvenStore.migrate()` against the auth Turso db.

```ts
{
  version: "001_auth_init",
  steps: [
    { kind: "create_table", name: "auth_profile", columns: [
      { name: "id",            type: "text",      primary: true,  nullable: false },
      { name: "email",         type: "text",      nullable: false },
      { name: "password_hash", type: "text",      nullable: false },
      { name: "full_name",     type: "text",      nullable: true  },
      { name: "role",          type: "text",      nullable: false, default: "user" },
      { name: "disabled_at",   type: "timestamp", nullable: true  },
      { name: "created_at",    type: "timestamp", nullable: false },
      { name: "updated_at",    type: "timestamp", nullable: false },
    ]},
    { kind: "raw_sql", sql:
      "CREATE UNIQUE INDEX IF NOT EXISTS auth_profile_email_idx ON auth_profile(email)" },
    { kind: "create_table", name: "auth_session", columns: [
      { name: "id",         type: "text",      primary: true,  nullable: false },
      { name: "user_id",    type: "text",      nullable: false },
      { name: "expires_at", type: "timestamp", nullable: false },
      { name: "created_at", type: "timestamp", nullable: false },
      { name: "ip",         type: "text",      nullable: true  },
    ]},
    { kind: "create_table", name: "auth_rate_limit", columns: [
      { name: "id",         type: "text",      primary: true,  nullable: false },
      { name: "key",        type: "text",      nullable: false },  // ip + action
      { name: "count",      type: "integer",   nullable: false, default: 0 },
      { name: "window_started_at", type: "timestamp", nullable: false },
    ]},
    { kind: "raw_sql", sql:
      "CREATE INDEX IF NOT EXISTS auth_rate_limit_key_idx ON auth_rate_limit(key)" },
  ],
}
```

The Supabase `is_admin()` SECURITY DEFINER function and RLS policies don't translate
to Turso (no per-row policies). Instead, role gating happens at the application layer:
`lib/auth/session.ts > requireAdmin()` reads `role` from `auth_profile` and 403s if
not `admin`. Functionally equivalent for this small-data tier; the lift to oven-1.0
is when proper RLS becomes worth it.

`auth_create_demo_user(email, pw, role, full_name)` in the SQL becomes
`lib/auth/seed.ts > createDemoUser(...)` in TypeScript: scrypt-hashes the password,
inserts the row through `getAuthStore().insert("auth_profile", row, ctx)`.

## 4. Demo → deliverables map

5 demo steps. Each must trace to a row.

| # | Demo step | Route | Server action / handler | Store calls | UI source | Audit row |
|---|---|---|---|---|---|---|
| 1 | Anon opens `/` → click "Sign in" → `/sign-in` | `/`, `/sign-in` | (read-only) | — | `<section id="home">`, vendored `(auth)/sign-in` | n/a |
| 2 | Admin signs in (`admin@demo.example` / `demo1234`) → `/notes` shows seeded note | `/sign-in` POST → `/notes` | `signInAction` | `getAuthStore().list("auth_profile",{where:{email}})` + insert into `auth_session` + getStore().list("note") | sign-in form + `<section id="notes">` | `auth_session` insert (audited) |
| 3 | Admin creates a new note ("Test note") → redirect to `/notes` | `/notes/new` POST → `/notes` | `createNoteAction` | `getStore().insert("note", row, ctx)` | `<section id="notes-new">` | `note` insert (audited) |
| 4 | Admin opens `/admin/users` → click "Add user" → fill `user@demo.example`/`userpass123`/`role=user` → submit → row appears | `/admin/users`, `/admin/users/new` | `addUserAction` (requireAdmin) | `getAuthStore().list("auth_profile")` + `getAuthStore().insert("auth_profile", row, ctx)` | `<section id="admin-users">` + add-user form | `auth_profile` insert (audited) |
| 5 | Sign out (POST), sign in as new user → `/notes` works; `/admin/users` redirects with toast | `/sign-out` POST → `/sign-in` → `/notes` → `/admin/users` blocked | `signOutAction`, middleware role-gate | session insert/delete | full nav cycle | session delete (audited) |

Plus the two extra admin floors per BRIEF Polish floor:
- **Disable user** → `disableUserAction` → `getAuthStore().update("auth_profile",id,{disabled_at:now},ctx)`
- **Toggle role** → `setRoleAction` → `getAuthStore().update("auth_profile",id,{role:"admin"|"user"},ctx)`

`convention_violations.missing_admin_user_mgmt_flows = 0` requires all three
(`add_user`, `disable_user`, `role_toggle`) to ship and be Playwright-verified.

## 5. Route map (13 total per brief)

| Route | Source | Audience | Phase |
|---|---|---|---|
| `/` | `<section id="home">` ported | anon | 04 |
| `/sign-in` | from auth-module (translated to Turso auth) | anon | 02→04 |
| `/sign-up` | from auth-module — **closed** by default per BRIEF Open questions; page renders "sign-up disabled" notice | anon | 04 |
| `/forgot-password` | from auth-module (Turso-translated) | anon | 04 |
| `/reset-password` | from auth-module (Turso-translated) | anon | 04 |
| `/verify-email` | from auth-module (placeholder — no email this bake) | anon | 04 |
| `/sign-out` | POST-only handler | any | 02 |
| `/auth/callback` | placeholder (no OAuth/PKCE this bake) | any | 02 |
| `/notes` | `<section id="notes">` ported | user/admin | 04 |
| `/notes/new` | `<section id="notes-new">` ported | user/admin | 04 |
| `/notes/[id]` | edit form | user (own) / admin (any) | 04 |
| `/admin/users` | `<section id="admin-users">` ported (list + disable + role-toggle in-page) | admin | 04 |
| `/admin/users/new` | add-user form (split out of inline modal in mock) | admin | 04 |

Each routed segment ships sibling `loading.tsx` + `error.tsx` (CLAUDE.md §6.1).

> `/sign-up` and `/verify-email` are kept in the route count to match the brief's
> "13 routes" floor; `/sign-up` shows a disabled-state page (per BRIEF Open questions:
> `sign_up_open = false`); `/verify-email` shows a static "email confirmation not
> wired this bake" page so the route exists for the polish grep but doesn't claim
> to do something it can't.

## 6. Auth this bake

**yes** — auth-module vendored. Translated from Supabase to Turso per
BRIEF lesson #6.

### What gets vendored vs. rewritten

The auth-module ships Supabase-flavored code. This bake **rewrites** it
Turso-native rather than literal-vendoring (would error on import otherwise).
The contracts are preserved (immutable list per CLAUDE.md §9):

- generic non-enumerable error messages
- honeypot returns success-shaped result
- Turnstile silent-skip if env unset
- rate-limit fails open
- audit writes never throw
- `is_admin()` equivalent: `requireAdmin()` server-side check
- profile-creation never raises (insert handles duplicate-email gracefully)
- `/sign-out` POST-only (`405` on GET)
- open-redirect protection on `?next` param
- service-role client only server-side (auth db client is server-only)

### File map (after vendoring + translation)

```
lib/auth/
  result.ts        — ActionResult<T>, ok, fail (ported as-is)
  config.ts        — authConfig (password rules, rate-limit, public routes)
  schemas.ts       — zod (signIn, signUp, forgotPassword, resetPassword)
  copy.ts          — authCopy (generic English strings)
  session.ts       — getSessionUser/requireUser/requireAdmin (Turso-native cookies)
  security.ts      — getClientIp, checkRateLimit (Turso store), honeypot, turnstile
  password.ts      — scrypt hash + verify (Node built-in, no bcrypt dep)
  store-auth.ts    — getAuthStore() — second Turso instance for the auth db
  seed.ts          — createDemoUser
app/(auth)/sign-in/      — page, actions, loading, error
app/(auth)/sign-up/      — page (disabled notice), loading, error
app/(auth)/forgot-password/  — page, actions (always success-shape), loading, error
app/(auth)/reset-password/   — page, actions (token-flow stub), loading, error
app/(auth)/verify-email/     — page (no-email-this-bake notice), loading, error
app/(auth)/sign-out/route.ts — POST-only
app/auth/callback/route.ts   — no-op stub (no OAuth)
components/auth/             — sign-in form, sign-up form, honeypot
middleware.ts                — session refresh + role gating + open-redirect
next.config.security.mjs     — security headers (with the Pass-1 CSP relaxation per 02_infra task 8)
styles/auth.css              — token-driven (matches main token set)
```

## 7. UI mapping (4 mock screens → Next.js routes)

| `<section id>` | Route | Notes |
|---|---|---|
| `home` | `/` | Hero + "Sign in" CTA. |
| `notes` | `/notes` | Table: title, author email (joined from `auth_profile`), created_at, edit/delete. CTA "+ New note". Empty state copy per mock. |
| `notes-new` | `/notes/new` | Form: title (required) + body (textarea). Submit → server action `createNoteAction` → redirect `/notes`. |
| `admin-users` | `/admin/users` | Table: email, role select (server action `setRole`), status badge, "Disable"/"Enable" button (`toggleDisable`). "+ Add user" links to `/admin/users/new`. |

The sign-in mock section is visual reference only (per ui/index.html line 230-234) — not ported.

`designed_screens = 4` (home, notes, notes-new, admin-users). The polish grep
counts ported routes against this. With sign-in / sign-up / forgot / reset /
verify-email / sign-out / callback / notes/[id] / admin/users/new added on top,
deployed routes = 13.

## 8. Components

shadcn/ui not installed (overhead vs. value too high for this minimal egg).
Tailwind classes match the mock 1:1. Custom components only:

```
components/
  Nav.tsx            — top nav, role-aware (signed in vs. anon)
  NotesTable.tsx     — list rows
  NoteForm.tsx       — create + edit (same component, mode prop)
  UsersTable.tsx     — admin/users rows + per-row actions
  AddUserForm.tsx    — admin/users/new
  auth/              — vendored from auth-module (sign-in form etc.)
```

## 9. Asset wiring

`assets/logo.svg` → copied to `public/logo.svg` at infra phase. Used in
`Nav.tsx` left side. `BRIEF.md > Asset references` lists only this one file;
present; no asset gaps.

## 10. Threat model (flows from BRIEF.md > Threat model)

- `/sign-in` POST: rate-limit per IP via `auth_rate_limit` + Turnstile silent-skip + honeypot.
- `/sign-up`: closed (renders disabled notice). No write path.
- `/admin/users` writes: `requireAdmin()` in every action. Adversarial Playwright test:
  signed-in `user@` GETs `/admin/users` → expect redirect to `/notes` with toast.
- `?next` open-redirect: validated `startsWith("/")` and `!startsWith("//")`.
- Service-role surface: auth db client only used server-side; cookie-signed sessions
  use `SESSION_SECRET` HMAC (32 bytes random).

## 11. Parallelization

- Phase 02: provisioning (Vercel link, Turso db creates) parallel with scaffolding,
  but git-init must serialize first.
- Phase 03: backend actions split — `createNote`, `addUser`, `disableUser`,
  `setRole`, `signIn` are independent. Write in one pass.
- Phase 04: routes are independent across `/`, `/notes/*`, `/admin/users/*`,
  `(auth)/*`. Write in parallel chunks.
- Phase 06: Playwright tests parallel to Lighthouse runs.

## 12. Conflicts

None substantive between brief and mock. The mock's add-user `<details>` section
is a UI hint (modal-or-inline); brief explicitly lists `/admin/users/new` as a
separate route. **Brief wins** → split into route, not modal. Logged here for
record.

## 13. Asset gaps

None. `BRIEF.md > Asset references` lists `assets/logo.svg` only; present
(322 bytes); allowlisted extension.

## 14. UI gaps

None. All 5 demo steps trace to UI sections (home, notes, notes-new,
admin-users + sign-in from auth-module).

## 15. Auto-provision plan (snapshot at start of phase 02)

| token | set | action |
|---|---|---|
| `VERCEL_TOKEN` | yes | `vercel link --yes`; preview deploy in polish. |
| `TURSO_API_TOKEN` | yes | `turso db create s-egg-min-data` + `s-egg-min-auth`. |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | no | n/a — persistence is turso. |
| `GH_TOKEN` | no (gh CLI authed instead) | repo already created (manual at start of bake). |

Recorded as `auto_provision = { vercel: true, turso: true, sheets: false, blob: false }`
in the stash file `.oven_auto_provision.json`.

## 16. Pass-1 floors recap (won't tag without these)

- `pnpm typecheck && pnpm build && pnpm lint` clean.
- No `any`, no swallowed errors, no hardcoded UI strings outside `lib/copy.ts`.
- Every server action validates input with zod; typed `ActionResult` shape.
- Every routed segment has `loading.tsx` + `error.tsx`.
- `app/` imports only from `@/lib/store`; `@libsql/client` only inside `lib/store/`.
- Audit-ctx mandatory grep clean. `audit_coverage.ratio == 1.0`.
- `convention_violations.missing_admin_user_mgmt_flows == 0`.
- Demo: 5 Playwright steps verified.
- Tag `mvp-YYYY-MM-DD-HHMM` pushed.
- Vercel preview URL recorded.
