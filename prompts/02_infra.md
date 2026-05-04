# oven-s — Phase 02 — Infra

## Inputs

- `PLAN.md > Schema sketch, Persistence, Roles, Demo data scope`
- `demo-data.json` (entities + initial rows)
- `lib/store/` (the agnostic adapter — already vendored in the template)
- `auth-module/` (vendored at the project root if PLAN says auth is
  needed; otherwise leave on disk and skip the copy step)

## Outputs

- Next.js scaffold (App Router, TS, Tailwind) — pinned versions
- `lib/store/config.ts` — `backend` set from `BRIEF.md > Persistence`
- Adapter env wired (one of turso / sheets / jsonrepo / pocketbase)
- Persistence migration applied (entities + audit_YYYY_MM)
- `demo-data.json` translated into the chosen backend
- `auth-module/` vendored (only if brief earns it):
  - `lib/auth/*`, `app/(auth)/**`, `app/auth/callback/`,
    `components/auth/*`, `styles/auth.css`, `middleware.ts`,
    `next.config.security.mjs`, plus a small auth-only Turso db
    (always Turso for credentials, even if main store is sheets/jsonrepo)
- `vercel.json` (already in template) committed
- `.env.example` updated for the chosen adapter
- Auto-provision results recorded:
  - `vercel link` if `VERCEL_TOKEN` set; preview later in polish
  - `turso db create <project>-s` if `TURSO_API_TOKEN` set AND
    (persistence is turso OR auth needed)
  - Spreadsheet auto-create if `GOOGLE_SERVICE_ACCOUNT_JSON` set AND
    persistence is sheets

## Tasks

1. Record phase start: `date -u +%s > .oven_phase_infra_start`.
2. **Git first.** This bake will not produce honest commits if the
   working tree isn't a real git repo. Be explicit:

   ```bash
   # Bootstrap git if missing (oven-s-1.0.2: was implicit, now mandatory).
   if [ ! -d .git ]; then
     git init -b main
   fi

   # Git author preflight (oven-s-1.0.4). Vercel rejects deploys whose
   # commit author email isn't recognized as a GitHub-linked email.
   # The seneca-small bake hit this with `alberto@navmii.com` (private
   # email not on the GitHub account). Catch it before the first push.
   author_email=$(git config user.email || echo "")
   if [ -z "$author_email" ]; then
     echo "BLOCKER: git config user.email unset — Vercel will reject the deploy"
     exit 1
   fi
   case "$author_email" in
     *@users.noreply.github.com|*@gmail.com|*@anthropic.com|*) : ;;  # known-good patterns
   esac
   # Note: Vercel checks against the GitHub user's verified emails list.
   # We can't verify that from here without the GitHub API, so we just
   # warn if the email looks corporate-private (no public TLD) and
   # continue — operator's call.

   # Set / verify origin from BRIEF.md > repo_url (call it $REPO_URL).
   if ! git remote get-url origin >/dev/null 2>&1; then
     git remote add origin "$REPO_URL"
   else
     existing=$(git remote get-url origin)
     if [ "$existing" != "$REPO_URL" ]; then
       echo "BLOCKER: origin '$existing' does not match BRIEF.md > repo_url '$REPO_URL'"
       exit 1
     fi
   fi

   # Initial commit (scaffold + brief + ui + assets + lib/store + demo-data.json)
   # and verify push round-trips.
   git add -A
   git commit -m "phase: infra — initial egg snapshot" || true   # noop if nothing to commit

   # If push fails because the GitHub repo doesn't exist yet, try to
   # create it via gh CLI (oven-s-1.0.4). Avoids the manual UI step
   # that caused Vercel to fail to link in seneca-small.
   if ! git push -u origin main 2>/dev/null; then
     if command -v gh >/dev/null 2>&1; then
       owner_repo=$(echo "$REPO_URL" | sed -E 's#.*github.com[:/]([^/]+/[^/.]+)(\.git)?$#\1#')
       gh repo create "$owner_repo" --private --source=. --push 2>/dev/null \
         || { echo "BLOCKER: git push failed and gh repo create did not succeed"; exit 1; }
     else
       echo "BLOCKER: git push failed and gh CLI not available — create the repo manually at https://github.com/new"
       exit 1
     fi
   fi
   ```

   If `git push` fails (auth, repo doesn't exist, network), halt with
   `BLOCKER.md`. Do not write code that can't be committed.
3. **Scaffold Next.js with pinned versions** (don't use `next@latest`):

   ```bash
   pnpm create next-app@latest . --typescript --tailwind --eslint --app \
     --src-dir=false --import-alias="@/*"
   pnpm add next@^15.5 react@^19 react-dom@^19 zod
   ```

   Pin pnpm:

   ```bash
   npm pkg set packageManager="pnpm@10.13.1"
   ```

   **Set `package.json > name` from `BRIEF.md > repo_url`** (oven-s-1.0.2).
   Derive the slug from the repo path's last segment, lowercase, replace
   non-`[a-z0-9-]` with `-`:

   ```bash
   slug=$(echo "$REPO_URL" | sed -E 's#.*/([^/]+)\.git$#\1#; s#.*/##' | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9-' '-')
   npm pkg set name="$slug"
   ```

   Default-template `name` (`oven-s-egg`) leaks through silently
   otherwise — the seneca-small bake shipped with `name: "oven-s-egg"`.

   Verify `pnpm build` clean before continuing.
4. **Wire the chosen adapter.** Read `BRIEF.md > Persistence`
   (default: `turso`). Write to `lib/store/config.ts`:

   ```ts
   export const config: { backend: Backend } = { backend: "<chosen>" };
   ```

   Install the optional dep for the chosen adapter, **promoting it
   from `optionalDependencies` to `dependencies`** (oven-s-1.0.4 — the
   template ships them as optional so an unused adapter doesn't pull
   weight, but the chosen one becomes a hard dep):

   - `turso` → `pnpm add @libsql/client` (auto-promotes from optional)
   - `sheets` → `pnpm add googleapis`
   - `jsonrepo` → `pnpm add @octokit/rest`
   - `pocketbase` → `pnpm add pocketbase` AND scaffold
     `lib/store/pocketbase.ts` from `lib/store/turso.ts` as a starting
     point (BLOCKER if you can't — pocketbase is documented as override).

   **If `BRIEF.md > Stack overrides > Storage` mentions Vercel Blob**
   (any brief with file uploads — reglamentos PDFs, recibos, adjuntos,
   covers): also `pnpm add @vercel/blob`. The template ships
   `lib/store/blob.ts` with the `BUCKETS` map placeholder; rewrite
   that map per the brief's bucket spec (mime regex + maxBytes +
   access). Don't author blob.ts from scratch — it already exists.

5. **Author the migrate + seed scripts.** Create `scripts/migrate.ts`
   and `scripts/seed.ts` in the egg. Both MUST start with:

   ```ts
   import "dotenv/config";   // oven-s-1.0.4: auto-load .env.local
   ```

   This kills the `set -a; source .env.local; set +a` ritual that
   bit seneca-small. The `dotenv` package ships in the template's
   `dependencies` (oven-s-1.0.4); no extra install needed.

   The `tsx` runner is in `devDependencies` (oven-s-1.0.4); the
   operator runs `pnpm tsx scripts/migrate.ts` etc. directly.

5. **Auto-provision per env tokens.** Record outcomes in a stash file
   `.oven_auto_provision.json` (gitignored; polish reads it for KPIs).

   > **⚠️ Vercel CLI gotchas before you start (oven-s-1.0.6 — learned
   > from seneca-small live deploy).** Read `DEPLOY-PITFALLS.md` at
   > the egg root before running any `vercel env` commands. Summary:
   >
   > 1. **`vercel env pull` returns `""` for Sensitive vars** (the
   >    default for tokens/long strings). The values ARE set on Vercel;
   >    the CLI just won't display them. So `env pull` is **not** a
   >    valid verification step — use the dashboard or just deploy and
   >    test instead.
   > 2. **`vercel env add` for the `preview` environment prompts for
   >    Git branch** after the value. Use `printf '%s\n\n'` (value +
   >    empty branch) or the prompt hangs and produces duplicates.
   > 3. **Long token values are unreliable via CLI add.** Web UI is
   >    canonical for production tokens. The CLI is fine for short
   >    plaintext values like `NEXT_PUBLIC_SITE_URL`.
   > 4. **`vercel env pull` clobbers `.env.local`.** Snapshot before
   >    any vercel operation that pulls.
   > 5. **Edit-after-save in the dashboard shows empty value fields**
   >    for Sensitive vars by design. The save worked; the value is
   >    just hidden. Don't keep re-saving — verify by deploying.

   - **Vercel** — if `VERCEL_TOKEN` set:
     ```bash
     pnpm dlx vercel@latest link --yes --token "$VERCEL_TOKEN"
     ```
     Set `auto_provision.vercel = true`. Otherwise `false` and emit
     manual recipe to `BLOCKER.md > manual setup`.

   - **Turso** — if `TURSO_API_TOKEN` set AND (persistence is turso OR
     auth-module is being vendored):
     ```bash
     # Idempotent: ignore "already exists" errors.
     turso db create "${PROJECT_SLUG}-data" || true
     # If auth-module vendored, also create the side auth db:
     turso db create "${PROJECT_SLUG}-auth" || true

     # Write to .env.local
     {
       echo "TURSO_DATABASE_URL=$(turso db show ${PROJECT_SLUG}-data --url)"
       echo "TURSO_AUTH_TOKEN=$(turso db tokens create ${PROJECT_SLUG}-data)"
       echo "AUTH_TURSO_DATABASE_URL=$(turso db show ${PROJECT_SLUG}-auth --url)"
       echo "AUTH_TURSO_AUTH_TOKEN=$(turso db tokens create ${PROJECT_SLUG}-auth)"
       echo "SESSION_SECRET=$(openssl rand -hex 32)"
     } >> .env.local
     ```

     **Push to Vercel env (oven-s-1.0.4 — handles the `preview`
     git-branch prompt that bit seneca-small).** The Vercel CLI for
     `preview` env asks "which Git branch?" after the value. Send the
     value + an empty line to satisfy both prompts:

     ```bash
     for k in TURSO_DATABASE_URL TURSO_AUTH_TOKEN \
              AUTH_TURSO_DATABASE_URL AUTH_TURSO_AUTH_TOKEN \
              SESSION_SECRET; do
       v=$(grep "^${k}=" .env.local | cut -d= -f2-)
       for env in production preview development; do
         # printf '%s\n\n' = value, then empty line for git-branch prompt.
         # Without the second \n, preview adds hang waiting for branch input.
         printf '%s\n\n' "$v" \
           | pnpm dlx vercel@latest env add "$k" "$env" 2>&1 \
           | grep -v 'WARNING! Value contains newlines'   # cosmetic — safe to ignore
       done
     done
     ```

     Set `auto_provision.turso = true`. Otherwise emit manual recipe.

   - **Sheets** — if `GOOGLE_SERVICE_ACCOUNT_JSON` set AND persistence
     is sheets:
     ```bash
     # Use the Sheets API to create a spreadsheet titled "<project>".
     # Save the resulting spreadsheetId to SHEET_ID.
     ```
     Write `GOOGLE_SERVICE_ACCOUNT_JSON` and `SHEET_ID` to `.env.local`
     and Vercel env (same `printf '%s\n\n'` pattern as above). Set
     `auto_provision.sheets = true`. Otherwise emit manual recipe.

   - **Vercel Blob** — if `auto_provision.vercel` is true AND
     `BRIEF.md > Stack overrides > Storage` mentions Blob:
     ```bash
     # oven-s-1.0.4: subcommand is `create-store`, NOT `blob store add`
     # (the latter was renamed in newer Vercel CLI; previous template
     # docs were stale).
     pnpm dlx vercel@latest blob create-store "${PROJECT_SLUG}-blob"
     # Interactive: pick "public" access (privacy is enforced at app
     # layer via /api/blob/[bucket]/[id]); say "yes" to link to project
     # and select all 3 environments. Auto-injects BLOB_READ_WRITE_TOKEN.

     # oven-s-1.0.6 ⚠️ CRITICAL: `blob create-store` triggers an
     # automatic `vercel env pull` that OVERWRITES .env.local with
     # the Production values. If Production has any mangled / empty
     # values (which happens if the env-add loop hit the newline trap),
     # your previously-good .env.local gets clobbered.
     #
     # The bake MUST snapshot .env.local BEFORE creating the blob store
     # and restore the canonical values AFTER if env pull mangled them.
     # The cleanest defense: never trust .env.local after a vercel
     # operation. Re-derive from authoritative sources:
     #   TURSO_DATABASE_URL=$(turso db show ${PROJECT_SLUG}-data --url)
     #   TURSO_AUTH_TOKEN=$(turso db tokens create ${PROJECT_SLUG}-data)
     #   ...etc
     ```
     Set `auto_provision.blob = true`.

6. **Apply persistence migration.** Build a `Migration` from
   `PLAN.md > Schema sketch`:

   ```ts
   import { getStore } from "@/lib/store";
   await getStore().migrate({
     version: "001_init",
     steps: [
       // one step per entity; type chosen by PLAN.md per adapter
       // plus an audit table/tab/file for the current month (the
       // adapter's migrate() pre-creates this)
     ]
   });
   ```

   For sheets: each `create_table` becomes `ensure_sheet_tab` with
   header row from the column list. For jsonrepo: each becomes
   `ensure_json_file` at `data/<entity>.json` with `[]`.

7. **Seed from `demo-data.json`.** Read the file, iterate each
   `entities[<name>]` array, call `store.insert(entity, row, { actor:
   "system", reason: "seed" })`. The adapter records audit rows. Use
   stable IDs from `demo-data.json` so re-running seed is idempotent
   (insert errors on duplicate id → caught and skipped with a
   one-line log; not a BLOCKER).

8. **Vendor `auth-module/`** — only if `PLAN.md > Auth this bake` is
   `yes`:

   The template clone landed it at the project root. Copy each unit
   into its final location, then delete the staging folder:

   ```bash
   # a) routes — the (auth) route group
   cp -R "auth-module/app/(auth)" app/

   # b) routes — the OAuth / PKCE / magic-link callback
   cp -R auth-module/app/auth app/

   # c) lib
   cp -R auth-module/lib/auth lib/

   # d) client components
   cp -R auth-module/components/auth components/

   # e) stylesheet
   mkdir -p styles
   cp auth-module/styles/auth.css styles/auth.css

   # f) middleware (or merge with existing)
   cp auth-module/middleware.ts middleware.ts

   # g) security headers
   cp auth-module/next.config.security.mjs next.config.security.mjs

   # h) env scaffold
   cat auth-module/.env.example >> .env.example   # de-dup keys after

   # i) Migrations: the auth-module supabase/migrations/auth_*.sql files
   #    do not apply directly to oven-s. Translate them into adapter
   #    migration steps for the auth-Turso db (NOT the main store):
   #    - profiles, auth_audit_log, auth_rate_limit
   #    - is_admin(), auth_rate_limit_hit(), auth_create_demo_user()
   #    For oven-s these become a parallel store instance against a
   #    second Turso db (env: AUTH_TURSO_DATABASE_URL +
   #    AUTH_TURSO_AUTH_TOKEN). Auto-provision those if
   #    auto_provision.turso is true.

   # j) Done — remove the staging folder.
   rm -rf auth-module
   ```

   Then in `next.config.ts` wire the security headers:

   ```ts
   import type { NextConfig } from "next";
   import { securityHeaders } from "./next.config.security.mjs";

   const nextConfig: NextConfig = {
     async headers() {
       return [{ source: "/(.*)", headers: securityHeaders() }];
     },
   };
   export default nextConfig;
   ```

   In `app/layout.tsx`:

   ```ts
   import "@/styles/auth.css";
   ```

   **CSP relaxation for Pass 1 (oven-s-1.0.4)**: the vendored
   `next.config.security.mjs` ships with `script-src 'self'` only.
   The auth-module's middleware is *supposed* to inject per-request
   nonces, but on oven-s (Turso, not Supabase) the nonce wiring isn't
   battle-tested. For Pass 1 demo-grade, relax `script-src` to allow
   inline (Next.js App Router needs it for hydration):

   ```bash
   # In the freshly vendored next.config.security.mjs, replace
   #   "script-src": ["'self'"],
   # with
   #   "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
   sed -i.bak \
     "s|\"script-src\": \[\"'self'\"\]|\"script-src\": [\"'self'\", \"'unsafe-inline'\", \"'unsafe-eval'\"]|" \
     next.config.security.mjs
   rm next.config.security.mjs.bak
   ```

   Document this in REPORT.md > Known issues so Pass 2 / lift-out
   tightens it via proper nonce middleware. Without this relaxation
   the deployed app shows a white screen because Next.js hydration
   scripts get blocked.

9. **Auth seed (deterministic).** Only if auth-module vendored. In a
   server-side script run during infra:

   ```ts
   await auth.createDemoUser({
     email: "admin@demo.example",
     password: "demo1234",
     role: "admin",
     name: "Admin",
   });
   await auth.createDemoUser({
     email: "user@demo.example",
     password: "demo1234",
     role: "user",
     name: "Demo User",
   });
   ```

   Same admin/pass on every fresh hatch; the hatched app's
   user-management UI lets the admin add/remove users and change
   passwords from there.

10. **Threat model audit trigger** — if `Persistence == jsonrepo` and
    `BRIEF.md > Threat model > GitHub-token surface` is empty, log a
    BLOCKER:

    ```
    ## [infra] — jsonrepo without threat-model entry
    - what: persistence=jsonrepo writes go through GITHUB_TOKEN; the
      brief did not declare a mitigation.
    - why: every public form that calls store.insert/update/delete is a
      write to the repo; rate-limit + auth gating must be planned.
    - impact: bake continues but threat surface is undocumented.
    - workaround: client must add a Threat model > GitHub-token surface
      row before the next bake.
    ```

11. Record phase end + duration into `KPIS.pass1.json >
    run.phase_durations.infra_seconds`.

## DoD

- `.git` directory exists (oven-s-1.0.2: bootstrap if missing).
- `git remote get-url origin` matches `BRIEF.md > repo_url`.
- Initial commit pushed to `origin/main` BEFORE any app code is
  written.
- Next.js pinned to `^15.5` (not 16+, not `latest`).
- `package.json > packageManager` pinned to `pnpm@10.13.1` (or pinned
  10.x). Lockfile committed.
- `package.json > name` set from `BRIEF.md > repo_url` slug
  (oven-s-1.0.2: not the template default `oven-s-egg`).
- `vercel.json` exists at repo root with `{"framework": "nextjs"}`.
- `lib/store/config.ts` has `backend` set from `BRIEF.md >
  Persistence`.
- Only the chosen adapter's dep installed (oven-s-1.0.4: promoted
  from `optionalDependencies` to `dependencies` for the chosen one).
- `tsx` and `dotenv` present (oven-s-1.0.4 — required for
  `scripts/migrate.ts` + `scripts/seed.ts`).
- `scripts/migrate.ts` and `scripts/seed.ts` start with
  `import "dotenv/config"` (oven-s-1.0.4 — kills the
  `set -a; source .env.local` ritual).
- If brief uses Vercel Blob: `@vercel/blob` installed, `lib/store/blob.ts`
  `BUCKETS` map populated from brief, `BLOB_READ_WRITE_TOKEN` in
  Vercel env (oven-s-1.0.4).
- Persistence migration applied (entities + current month's audit
  table/tab/file present).
- `demo-data.json` seeded; audit rows present for each seed insert
  (so `audit_coverage.ratio` starts at 1.0).
- `auto_provision.{vercel,turso,sheets,blob}` recorded for polish
  (oven-s-1.0.4 added `blob`).
- If brief earned auth: `auth-module/` consumed (no staging folder
  remaining); `app/layout.tsx` imports `@/styles/auth.css`; demo
  admin + demo user seeded.
- `.env.example` lists every required var for the chosen adapter (and
  auth, if vendored).
- `pnpm typecheck && pnpm build` clean.

## Commit

`phase: infra — <one-liner>`
