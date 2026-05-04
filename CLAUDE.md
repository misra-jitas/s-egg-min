# CLAUDE.md — oven-s build conventions

> The single source of truth for **how** to build an s-egg.
> `BRIEF.md` is the single source of truth for **what** to build.
> If the brief is missing, empty, or lacks `repo_url`, halt and write
> `BLOCKER.md`. Do not improvise.
> Convention version: **oven-s-1.0**.

---

## 1. Mission

Bake a near-production small application from an **egg** (brief + ui +
assets) in one pass. Output: tagged MVP (`mvp-YYYY-MM-DD-HHMM`) deployed
to a Vercel preview, backed by the persistence tier the brief picked
(turso / sheets / jsonrepo / pocketbase).

Demo-grade is the floor. oven-s does NOT run Pass 2 / Beta1 by default;
that namespace is stubbed (`prompts/pass2/`). When an s-egg outgrows
itself, **lift it to oven-1.0** rather than retrofitting Pass 2 here.

## 2. Inputs (only three)

- **`BRIEF.md`** — the ONLY source of requirements. Read first. Treat
  every section as authoritative. If a requirement isn't in the brief,
  it doesn't exist this bake.
- **`ui/`** — the ONLY source of design. Source-level HTML/CSS/JS folder
  (typically a Claude Design export). One subfolder per screen.
- **`assets/`** — the ONLY source of binary inputs.
  - **Allowed**: `logo.{svg,png,webp}`, `favicon.{ico,svg,png}`,
    `fonts/*.{woff2,woff,otf,ttf}` (with `assets/fonts/LICENSE.txt`),
    `images/*.{jpg,jpeg,png,webp,avif,svg}`, `pdf/*.pdf`,
    `data/*.{csv,tsv,json}`.
  - **Banned**: audio, video, transcripts, datasets > 25 MB, anything
    not enumerated above unless brief whitelists it under `Stack
    overrides > Asset additions`.
  - The polish phase greps `assets/` for banned extensions and writes
    the count to `convention_violations.asset_violations`.

**No other context allowed.** Transcripts, audio, meeting PDFs, Slack
exports, Notion dumps — ignored. If something looks like a missing
requirement, log to `BLOCKER.md > possible missing brief items` and
skip. Never implement.

`prompts/` — phase prompts. Execute in order via `prompts/00_oven.md`.

## 3. Default stack (overridable in brief `> Stack overrides`)

- **Frontend**: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui.
  - Pin to `next@^15.5` + `react@^19` + `react-dom@^19`. Never
    `next@latest` (resolves to 16+, breaks CSS `@import` order, renames
    `middleware`→`proxy`).
  - `app/globals.css` MUST start with any `@import` lines BEFORE
    `@tailwind` directives.
- **Package manager**: **pnpm**, pinned via `package.json >
  packageManager` (e.g. `"packageManager": "pnpm@10.x"`). Lockfile
  committed.
- **Backend**: Next.js server actions + route handlers; zod at every
  boundary.
- **Persistence (NEW)**: chosen from `BRIEF.md > Persistence`. Default:
  `turso`. Adapter lives at `lib/store/`; backend-specific code never
  leaks into `app/`. See `§14 Persistence adapter`.
- **Auth (brief-driven)**: vendor `auth-module/` only when
  `BRIEF.md > Audiences / roles` lists roles beyond `public`. When
  vendored, auth credentials always live in Turso (Sheets is not safe
  for password hashes), even if the main store is sheets/jsonrepo —
  this is the documented "tier-mix" setup.
- **Hosting**: Vercel. Repo MUST contain `vercel.json` with
  `{"framework": "nextjs"}`.
- **Testing**:
  - Pass 1: Playwright smoke (must actually RUN).
  - Pass 2: stubbed; not exercised by oven-s.
- **Email**: Resend (only if brief requires).
- **Optional, brief-toggled**: `posthog`, `umami`, `pocketbase`
  (override of the default adapter).

## 4. Languages

- Code, identifiers, file paths, commits, comments: **English**.
- UI copy: language(s) specified in `BRIEF.md > UI Language`.
- The polish phase MUST extend the hardcoded-UI character class per
  `UI Language` before running the grep (logs to BLOCKER if not done).

## 5. Phase order

Sequential between phases. Within a phase, parallelize independent
units. Never start phase N+1 until phase N's DoD is green.

### Pass 1 — MVP bake (oven-s)

1. **Plan** → `prompts/01_plan.md` → `PLAN.md`
2. **Infra** → `prompts/02_infra.md` → Next.js scaffold, adapter wired,
   auto-provision (Vercel/Turso/Sheets when env tokens present),
   `auth-module/` vendored if brief earns it, `demo-data.json` translated
   into adapter seed
3. **Backend** → `prompts/03_backend.md` → server actions, zod,
   lifecycle, `AuditCtx` mandatory on every store write
4. **Frontend** → `prompts/04_frontend.md` → tokens, screens, copy
   module, asset wiring
5. **Wire** → `prompts/05_wire.md` → nav, role gating (if auth), error
   states
6. **Polish** → `prompts/06_polish.md` → Playwright (run), Lighthouse,
   deploy, honesty pass, `REPORT.md` + `KPIS.pass1.json`, tag
   `mvp-YYYY-MM-DD-HHMM`

### Pass 2 — stubbed

`prompts/pass2/README.md` documents the namespace. No prompts. If a
brief.delta arrives, `prompts/00_oven.md` halts with a BLOCKER pointing
the operator at the lift-to-oven-1.0 procedure in
`docs/FUNDAMENTALS-oven-s.md > Lift-out`.

## 6. Definition of done

Every phase ends with `pnpm typecheck && pnpm build && pnpm lint` clean.
Plus phase-specific DoD listed in each `prompts/0X_*.md`.

### 6.1 Pass 1 floors (all required for the `mvp-` tag)

- `pnpm typecheck && pnpm build && pnpm lint` clean.
- No `any` (broad grep clean).
- No swallowed errors (multiline grep clean).
- No hardcoded UI strings outside `lib/copy.ts` /
  `messages/<lang>.json`.
- Every server action validates input with zod.
- Typed result contract `{ ok: true, data } | { ok: false, error: { code, message, fieldErrors? } }`.
- Every routed segment has sibling `loading.tsx` (Skeleton, not
  full-page spinner) AND `error.tsx`.
- Every screen has empty / loading / error states.
- **Persistence adapter contract preserved**: `app/` imports only from
  `@/lib/store` — no direct `@libsql/client` / `googleapis` /
  `@octokit/rest` imports outside `lib/store/`.
- **Audit-ctx mandatory**: every `store.insert/update/delete` call site
  passes an `AuditCtx`. Honesty grep:
  ```
  rg -U "store\.(insert|update|delete)\([^)]*\)" app/ \
    | rg -v "ctx[,)]"
  ```
  → must return nothing. Counts go to
  `convention_violations.unaudited_writes` AND
  `convention_violations.missing_audit_ctx_in_action`.
- `audit_coverage.ratio == 1.0` (every write produced an audit row).
- Asset folder: only allowed extensions; `asset_violations == 0`.
- Auto-provision recorded: `run.auto_provision.{vercel,turso,sheets}`
  populated (`true` if env token present and provisioning ran; `false`
  if skipped; never missing).
- If `BRIEF.md > Audiences / roles` ≠ `public`:
  - `auth-module/` vendored.
  - Demo admin + demo user seeded via `auth_create_demo_user`
    (deterministic creds: `admin@demo.example` / `demo1234`,
    `user@demo.example` / `demo1234`).
  - All Pass-1 floors from `oven-1.0` `auth-module` apply (sign-out
    POST-only, open-redirect probe lands at `/`, etc.).
- Tag `mvp-YYYY-MM-DD-HHMM` pushed.

## 7. Git workflow

Brief `> repo_url` is **required**. If missing or `git remote get-url
origin` does not match it, halt with `BLOCKER.md`.

- **Phase 02 prerequisite**: before writing any code, run `git init` (if
  needed), set `origin` from `repo_url`, push an initial commit, verify
  `git push` round-trips.
- Branch: **main only**.
- Commits: **one squashed commit per phase**, pushed at phase end.
  Format: `phase: <name> — <one-line summary>`.
- **Tag (non-negotiable)**: `mvp-YYYY-MM-DD-HHMM`. Same prefix as
  oven-1.0 — the `INDEX.md` `persistence` column disambiguates.
- Never force-push. Never commit secrets, `.env*` (except
  `.env.example`), `node_modules`, build output, or `.claude/`.

## 8. Conventions

- DB / sheet tab / json key: `snake_case`. TS: `camelCase`. Routes:
  `kebab-case`. Components: `PascalCase`.
- File layout (Next.js App Router):
  ```
  app/<route>/page.tsx
  app/<route>/actions.ts          # imports store from @/lib/store
  app/<route>/loading.tsx
  app/<route>/error.tsx
  app/api/<resource>/route.ts
  app/(auth)/**                   # vendored from auth-module/ (only if brief earns it)
  app/auth/callback/route.ts      # vendored from auth-module/
  lib/store/                      # the persistence adapter (NEVER imported except via index.ts)
  lib/auth/*                      # vendored from auth-module/ (only if brief earns it)
  lib/validations/*.ts            # zod
  lib/lifecycle.ts                # state-machine, if applicable
  lib/copy.ts | messages/<lang>.json
  components/<Domain>/*.tsx
  components/auth/*               # vendored from auth-module/
  components/ui/*                 # shadcn/ui
  styles/tokens.css
  middleware.ts                   # vendored from auth-module/ if brief earns it
  next.config.security.mjs        # vendored from auth-module/ if brief earns it
  e2e/*.spec.ts                   # Playwright smoke
  ```
- Validation: zod. One schema per server action input/output.
- Forms: react-hook-form + zod resolver.
- Errors: typed result. Surface via toast or inline state.

## 9. Guardrails

- Secrets only in `.env.local` (never committed) and Vercel project env.
  `.env.example` lists every required var with empty values.
- Persistence adapter is the only thing that talks to the backend. If a
  phase considers importing `@libsql/client` / `googleapis` /
  `@octokit/rest` from `app/`, log to BLOCKER and refactor through the
  adapter.
- **Auth-module immutable contracts** (when vendored): generic
  non-enumerable error messages, honeypot returns success-shaped
  result, Turnstile silent-skip if env unset, rate-limit fails open,
  audit writes never throw, `is_admin()` SECURITY DEFINER (no
  recursion), profile-creation trigger never raises, sign-out POST-only,
  PKCE callback, open-redirect protection, service-role client only
  server-side. Don't break these.

## 10. When blocked

Append to `BLOCKER.md` (committed, not gitignored):

```
## [phase] — <unit>
- what: <one line>
- why: <root cause>
- impact: <what this blocks at demo>
- workaround: <what you did instead, or "skipped">
```

Skip the unit, move on. Do not burn the bake on one thing.

## 11. End-of-bake artifacts

Every bake ends with:

- `REPORT.md` — human-readable.
- `KPIS.pass1.json` — machine-valid JSON. Schema below.
- `BLOCKER.md` — every blocker. Committed.
- Tag `mvp-YYYY-MM-DD-HHMM` pushed.
- Row appended to `../INDEX.md`.

### `REPORT.md`

- **Built** — what shipped (route + one-line behavior).
- **Skipped** — what didn't, link to `BLOCKER.md` entry.
- **Demo script** — each step + ✅/❌ + URL on preview.
- **Honesty pass** — counts from `convention_violations` (incl. new
  `unaudited_writes`).
- **Audit coverage** — ratio + missing-write list.
- **Auto-provision** — what the bake set up itself (Vercel/Turso/Sheets).
- **Persistence tier** — `run.persistence` callout.
- **Known issues** — broken-but-non-blocking.
- **Next-bake TODOs** — what the next bake picks up (or "lift to
  oven-1.0").
- **Preview URL** — Vercel preview link.
- **Tag** — `mvp-YYYY-MM-DD-HHMM`.

### KPIs schema (`KPIS.pass1.json`)

```jsonc
{
  "run": {
    "client": "<from BRIEF.md>",
    "date": "YYYY-MM-DD",
    "convention_version": "oven-s-1.0",
    "pass": 1,
    "temperature": "mvp",
    "tag": "mvp-YYYY-MM-DD-HHMM",
    "preview_url": "https://...vercel.app",
    "repo_url": "https://github.com/.../...",
    "wall_clock_seconds": 0,
    "started_at": "ISO-8601",
    "finished_at": "ISO-8601",
    "phase_durations": {
      "plan_seconds": 0,
      "infra_seconds": 0,
      "backend_seconds": 0,
      "frontend_seconds": 0,
      "wire_seconds": 0,
      "polish_seconds": 0
    },
    "persistence": "turso",                  // NEW
    "auto_provision": {                      // NEW
      "vercel": false,
      "turso": false,
      "sheets": false
    }
  },
  "ui_coverage": {
    "designed_screens": 0,
    "deployed_routes": 0,
    "ratio": 0
  },
  "demo": {
    "steps_planned": 0,
    "steps_verified_playwright": 0,
    "ratio": 0
  },
  "audit_coverage": {                        // NEW
    "writes_total": 0,
    "writes_audited": 0,
    "ratio": 0
  },
  "lighthouse": {
    "<route>": { "performance": 0, "accessibility": 0, "best_practices": 0, "seo": 0 }
  },
  "convention_violations": {
    "missing_loading_tsx": 0,
    "missing_error_tsx": 0,
    "hardcoded_ui_strings": 0,
    "swallowed_catches": 0,
    "admin_columns_leaked": 0,
    "any_types": 0,
    "asset_violations": 0,
    "unaudited_writes": 0,                   // NEW
    "missing_audit_ctx_in_action": 0         // NEW
  },
  "security_findings": [
    { "severity": "high|med|low", "file": "<path>:<line>", "issue": "<one line>", "fix": "<one line>" }
  ],
  "dependency_inventory": [
    { "package": "next", "version": "15.5.x", "last_published": "ISO-8601" }
  ],
  "blockers_count": 0
}
```

The polish phase computes each value via grep / find / `pnpm list`,
never estimation. After writing, append a row to `../INDEX.md`.

### Parent `INDEX.md` row

Columns: client, date, conv. version, pass, temperature, repo, preview,
ui_coverage_ratio, demo_ratio, audit_coverage_ratio, persistence,
auto_provision (terse, e.g. `V+T`), wall_clock_minutes, blockers, tag.

## 12. Auto-provision rules

Phase 02 inspects the operator's environment and provisions when tokens
are present. Each decision recorded in `KPIS.pass1.json >
run.auto_provision`.

- `VERCEL_TOKEN` set → `vercel link` (idempotent) + `vercel env push`
  for the chosen adapter's vars + preview deploy at end of polish.
  `auto_provision.vercel = true`.
- `TURSO_API_TOKEN` set AND (`Persistence == turso` OR auth-module
  vendored) → `turso db create <project>-s` (idempotent — no-op if
  exists) + write `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` to
  `.env.local` and Vercel env. `auto_provision.turso = true`.
- `GOOGLE_SERVICE_ACCOUNT_JSON` set AND `Persistence == sheets` →
  create new spreadsheet via Sheets API, name tabs from the schema
  (one tab per entity + one `audit_YYYY_MM` tab), write `SHEET_ID` to
  `.env.local` and Vercel env. `auto_provision.sheets = true`.

When a token is missing, infra phase prints the manual recipe
(2–4 lines) and continues with the corresponding `auto_provision.*`
flag set to `false`. Never halt the bake on missing auto-provision —
the manual path stays valid.

## 13. Persistence adapter

Source under `lib/store/`. Single contract; three implementations.

```ts
// lib/store/types.ts
export interface OvenStore {
  list(table: string, filter?: Filter): Promise<Row[]>
  read(table: string, id: string): Promise<Row | null>
  insert(table: string, row: Row, ctx: AuditCtx): Promise<Row>
  update(table: string, id: string, patch: Patch, ctx: AuditCtx): Promise<Row>
  delete(table: string, id: string, ctx: AuditCtx): Promise<void>
  migrate(plan: Migration): Promise<void>
}

export interface AuditCtx {
  actor: string                  // user id, "system", or "anonymous"
  ip?: string
  reason?: string                // optional human-readable cause
}
```

- `app/` may import only `getStore()` and types from `@/lib/store`.
  Backend-specific imports (`@libsql/client`, `googleapis`,
  `@octokit/rest`, `pocketbase`) live ONLY inside `lib/store/`.
- `audit.append({ ts, actor, action, entity, entity_id, before, after,
  ip })` is called by the adapter on every write. Host code cannot
  bypass it.
- Audit log is monthly-rotated: table / sheet tab / file named
  `audit_YYYY_MM`.
- `getStore()` reads `BRIEF.md > Persistence` (recorded in the synthesized
  `lib/store/config.ts` at infra phase) and returns the correct
  implementation. No runtime branching in user code.

---

The oven's job: turn `BRIEF.md` + `ui/` + `assets/` into something the
client can ship. oven-s is the small-data tier. Same egg, lighter bake.
