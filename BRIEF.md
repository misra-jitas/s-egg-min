# BRIEF — s-egg-min (oven-s minimum hatchable test egg)

> **Purpose**: the smallest possible egg that exercises the full
> oven-s pipeline end-to-end (bootstrap → bake → push to Vercel →
> live with auth working + admin can create users).
>
> Read this brief AND `oven-s/DEPLOY-PITFALLS.md` before running any
> `vercel env` commands.
> Convention: **oven-s-1.0.6** (or whatever the current patch level is).

---

## Lessons baked in (read first)

This is the regression-test egg. Every floor here was paid for by an
earlier real client (seneca-small, timesapace).

1. **`ui/index.html` is the floor**: every `<section>` ships, no
   silent cuts. Floor: `convention_violations.missing_home_sections == 0`.
2. **AuditCtx mandatory** on every store write. Floor:
   `audit_coverage.ratio == 1.0`.
3. **Vercel Blob URLs** never exposed in HTML; gated via API route.
   (Not exercised here — no file uploads in this minimal egg, but the
   pattern is reserved.)
4. **Admin users created via UI**, not via re-running seed. Pass-1
   floor (NEW for this fixture): `/admin/users` list+add+disable+role-toggle
   shipped and Playwright-verified.
5. **`vercel env pull` returns `""` for Sensitive vars** —
   verification by deploy, not by `env pull`. (DEPLOY-PITFALLS §1.)
6. **Template `auth-module/` Supabase SQL** is NOT copied verbatim
   into oven-s eggs — translate to programmatic
   `OvenStore.migrate()` calls (timesapace did this correctly).

---

## repo_url **(required)**

<https://github.com/misra-jitas/s-egg-min.git>

> The bootstrap script `oven-s/scripts/new-s-egg.sh` creates this
> repo via `gh repo create` if missing.

## One-liner **(required)**

The minimum hatchable s-egg: 1 entity (`note`), 2 roles (admin /
user), sign-in via vendored auth-module, admin can create + disable
+ role-toggle additional users from `/admin/users`. Used to validate
that the oven-s pipeline cooks a working app end-to-end without
manual surgery.

## Audiences / roles **(required)**

- **anon** — reads `/`, `/sign-in`. Cannot list or create notes.
  Cannot reach `/admin/*`.
- **user** — signed in as a non-admin. Lists `/notes`, creates
  notes via `/notes/new`. Cannot reach `/admin/*` (redirects to
  `/notes` with toast).
- **admin** — signed in with `role = 'admin'`. Can do everything a
  user can, plus `/admin/users` (list + add + disable + role-toggle).

> Three roles ⇒ oven-s vendoriza `auth-module/` automáticamente.
> Side Turso db: `s-egg-min-auth` (separate from `s-egg-min-data`).

## Privacy model **(required)**

**Hybrid.**

- Public: `/`, `/sign-in` (and the rest of `auth-module` — sign-up
  may be disabled per Open Questions).
- Private (resident or admin): `/notes`, `/notes/new`, `/notes/[id]`.
- Admin-only: `/admin/users` (list + add + disable + role-toggle).

## Persistence **(required, oven-s-specific)**

**turso.** Justification:

- 1 entity + auth users + audit log = trivially fits Turso free tier.
- SQL needed for the `note` join with `auth_user.email` (admin
  surfaces "created by" column).
- This is the regression-test default — any other adapter would
  validate a different tier.

## Entities + relations **(required)**

| entity | key fields | anon read | user read | user write | admin read | admin write |
|---|---|---|---|---|---|---|
| `note` | `id`, `title`, `body`, `author_id`, `created_at`, `updated_at` | no | own + others | insert (own) | all | all |
| `AuthProfile` (auth-Turso) | `id`, `email`, `password_hash`, `full_name`, `role` (`'user'` \| `'admin'`), `disabled_at`, `created_at`, `updated_at` | no | self | self (limited) | all | all |

`audit_2026_05` etc. (created by adapter monthly) — schema fixed:
`ts, actor, action, entity, entity_id, before_json, after_json, ip`.

## Unidad viva + lifecycle

None. `note` has no state machine. `AuthProfile.disabled_at` is the
only state-ish column — toggled by admin via `/admin/users` button.

## Key flows **(required)**

1. **Sign in** — `/sign-in` → enter `admin@demo.example` / `demo1234`
   → redirect to `/notes`.
2. **Create note** — `/notes/new` → form (title + body) → submit →
   redirect to `/notes` → new row at top.
3. **List notes** — `/notes` → table with title, author email,
   created_at, edit/delete buttons (admin can edit any; user can
   edit own).
4. **Admin: list users** — `/admin/users` → table with email, role,
   disabled status, "Add user" button at top.
5. **Admin: add user** — `/admin/users/new` (or modal) → form
   (email, password, role select) → submit → redirect to
   `/admin/users` → new row.
6. **Admin: disable / enable user** — per-row button toggles
   `disabled_at`. Disabled users get sign-in rejected with a generic
   "auth failed" message (no enumeration).
7. **Admin: change role** — per-row dropdown swaps `user` ↔ `admin`.
   Updates immediate; user's next page load reflects the new role.
8. **Sign out** — POST `/sign-out` (no GET handler) → redirect to
   `/`.

## Design

- **Vibe** (3 adjectives): minimal · neutral · functional.
- **UI source**: `ui/index.html` (this fixture). 4 screens defined
  inline as a single static HTML mock. Phase 04 splits them into
  routes per the screen index in `ui/README.md`.
- **Design overrides**: none. Use Tailwind defaults + shadcn/ui
  primitives. No brand colors, no custom fonts (system stack).

### Required home page sections

Single `<section id="home">` is the entire home page. The "12
section" pattern from timesapace doesn't apply here — this is a
minimal egg.

### Required routes

Phase 04 ships exactly these:

- `/` — landing with sign-in CTA.
- `/sign-in`, `/sign-up` (sign-up disabled — see Open questions),
  `/forgot-password`, `/reset-password`, `/verify-email`,
  `/sign-out`, `/auth/callback` — vendored from `auth-module/`.
- `/notes` — list, signed-in only.
- `/notes/new` — create form, signed-in only.
- `/notes/[id]` — view + edit form, signed-in only (own; admin can
  edit any).
- `/admin/users` — admin-only list.
- `/admin/users/new` — admin-only add form (or modal in
  `/admin/users`).

That's 13 routes. Polish phase greps `app/**/page.tsx` and confirms
exactly these.

## Asset references

`assets/logo.svg` — single placeholder logo, used in top nav.
Nothing else. (This is intentional — minimal egg.)

## UI Language **(required)**

English (default). No multi-language. Hardcoded-UI grep uses default
Latin character class `[A-ZÁ-Úa-zá-úñ]`.

## Demo data scope

- **AuthProfile** (vía auth-module): exactly **1 admin user**
  seeded: `admin@demo.example` / `demo1234`. **No second user
  seeded** — the test is that admin creates the second user via
  `/admin/users`.
- **note**: 1 row seeded by `admin@demo.example` with title
  "Welcome to s-egg-min" and body "If you're reading this, the seed
  worked. Try creating another note above."
- **EmailRecipient / EmailLog**: not used (no email simulation in
  this minimal egg).

## Demo script **(required)**

5 steps. Order matters. Playwright verifies each.

1. **Anon** opens `/` → sees landing with sign-in CTA. Click "Sign
   in" → `/sign-in`.
2. **Admin** signs in (`admin@demo.example` / `demo1234`) → redirect
   to `/notes` → sees the 1 seeded note ("Welcome to s-egg-min").
3. **Admin** clicks "New note", fills title "Test note" + body
   "lorem ipsum" → submit → redirect to `/notes` → new row at top.
4. **Admin** opens `/admin/users` → sees 1 user (admin themselves)
   → click "Add user", fills `user@demo.example` /
   `userpass123` / role=`user` → submit → redirect to
   `/admin/users` → new row appears.
5. **Sign out** (top nav button — POST). New tab: `/sign-in` →
   sign in as `user@demo.example` / `userpass123` → redirect to
   `/notes` → can see notes. Try `/admin/users` → redirect to
   `/notes` with "no permission" toast.

## Stack overrides

Defaults oven-s. No additions. No overrides. **This is intentional**
— this fixture validates the default-path bake.

- Persistence: `turso` (default).
- Storage: NOT used (no file uploads).
- Vercel Blob: NOT created (`auto_provision.blob = skipped` —
  documented in REPORT).
- Email: NOT used (Resend not wired).
- Glasswing: off (default).

## Threat model (recommended)

- **Anon-facing form** (`/sign-in` POST): rate-limit per IP from
  `auth_rate_limit` table (already in vendored auth-module) +
  Turnstile silent-skip if env unset + honeypot.
- **Sign-up route**: closed by default (per Open questions). If the
  brief opts in via `Stack overrides > sign_up_open = true`, anon
  rate-limit applies.
- **`/admin/users` write paths**: `requireAdmin()` in every action.
  Playwright adversarial test: signed-in `user@` hits
  `/admin/users` → expect redirect.
- **Open redirect**: `?next` param in `/sign-in` allow-listed to
  same-origin `^/(notes|admin)(/|$)`.
- **Service-role surface**: no anon path uses elevated tokens.

## Out of scope

- Tag prefix beyond default `mvp-`.
- Pass 2 / Beta1 (oven-s doesn't run Pass 2 by default).
- Multi-language UI.
- Email confirmation flows (Pass 2).
- File uploads.
- Rich text editor (notes are plain text only).
- Pagination on `/notes` or `/admin/users` (small data, single page).

## Bake closure (non-negotiable, oven-s shape)

The polish phase MUST produce these files. No silent skips.

- **`REPORT.md`** — Built table covering all 13 routes + 5 demo
  steps + 3 admin actions. Persistence callout. Auto-provision
  summary (vercel/turso may be auto, blob/sheets will be `false`).
  Audit coverage section. **Patterns ported** section listing which
  oven-s/senecahoa patterns landed (StatusPill — yes; LockedCard —
  no; etc.).
- **`BLOCKER.md`** — every ⚠️ or ❌ with what / why / impact /
  workaround.
- **`KPIS.pass1.json`** — schema oven-s-1.0.6:
  - `run.convention_version = "oven-s-1.0.6"`
  - `run.persistence = "turso"`
  - `run.auto_provision.{vercel, turso, sheets, blob}` populated
  - `audit_coverage.ratio == 1.0` (floor)
  - `convention_violations.{unaudited_writes, missing_audit_ctx_in_action, asset_violations} == 0` (floors)
  - `convention_violations.missing_home_sections == 0` (floor —
    just `home` for this minimal egg, but the grep still runs)
  - `demo.steps_verified_playwright == 5` (floor: all 5 demo steps
    pass)
  - `user_management.flows_required` includes `add_user`,
    `disable_user`, `role_toggle` — all Playwright-verified
    (NEW floor for this fixture):
    `convention_violations.missing_admin_user_mgmt_flows == 0`.

**Polish floor (NEW for s-egg-min — the regression test)**:

```bash
# /admin/users page exists
[ -f app/admin/users/page.tsx ] || echo "FAIL: /admin/users missing"

# Add user action exists
rg -l "addUser|createUser" app/admin/users/ || echo "FAIL: addUser action missing"

# Disable + role-toggle actions exist
rg -l "disableUser|toggleRole|setRole" app/admin/users/ || echo "FAIL: user-mgmt mutations missing"

# Playwright covers admin → add user → sign-in as new user
rg -l "adminAddsUser|adminCreatesUser" e2e/ || echo "FAIL: e2e for admin user-mgmt missing"
```

If any FAIL: BLOCKER + refuse `mvp-` tag.

## Open questions

- **sign-up open or closed?** Default for this fixture: **closed**.
  Admin invites via `/admin/users > Add user`. Reasoning: the whole
  point of this test is the admin-user-management flow.
- **Repo location**: new `s-egg-min` repo. Not reusing any v1/v2
  artifact — fresh slate.
- **Where does the egg actually live for the bake?** This fixture
  lives at `oven-s/tests/s-egg/`. To bake, the operator runs
  `new-s-egg.sh s-egg-min` (creates fresh egg folder), then copies
  `BRIEF.md` + `ui/` + `assets/` + `demo-data.json` from this
  fixture into the new egg. See `tests/s-egg/README.md`.

---

## Pre-bake checklist (operator)

Before running the bake:

1. **Tokens in shell**:
   ```bash
   export VERCEL_TOKEN=...        # https://vercel.com/account/tokens
   export TURSO_API_TOKEN=...     # turso auth api-tokens mint <name>
   export GH_TOKEN=...            # if gh CLI not already authed
   ```
2. **Bootstrap the egg**:
   ```bash
   cd /home/w/Documents/webmaster/appbake/oven-s
   ./scripts/new-s-egg.sh s-egg-min
   ```
3. **Copy fixture content into the new egg**:
   ```bash
   FIXTURE=/home/w/Documents/webmaster/appbake/oven-s/tests/s-egg
   EGG=/home/w/Documents/webmaster/appbake/s-egg-min  # (or wherever new-s-egg created it)
   cp $FIXTURE/BRIEF.md $EGG/BRIEF.md
   cp -R $FIXTURE/ui/. $EGG/ui/
   cp -R $FIXTURE/assets/. $EGG/assets/
   cp $FIXTURE/demo-data.json $EGG/demo-data.json
   ```
4. **Verify**: `BRIEF.md`, `ui/`, `assets/`, `demo-data.json` are in
   place. `package.json > name` will be set by phase 02 from the
   repo URL.
5. **Read `oven-s/DEPLOY-PITFALLS.md`** before bake. 5-min read,
   saves ~30 min of debugging.
6. **Bake**:
   ```bash
   cd $EGG
   git add . && git commit -m "feat: s-egg-min ready for bake" && git push
   claude --dangerously-skip-permissions "$(cat prompts/00_oven.md)"
   ```

Walk away. Come back to a live Vercel preview + working sign-in +
working admin user creation + tag pushed + closure files written.

If anything in the pipeline requires manual surgery, **that's the
oven-s patch we're hunting**.
