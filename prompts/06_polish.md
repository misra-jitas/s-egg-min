# oven-s — Phase 06 — Polish

## Inputs

- Working app from phase 05.
- `BRIEF.md > Demo script`
- `ui/screens/*` (for KPI counting)
- `assets/` (for KPI counting)
- `.oven_auto_provision.json` (set by infra; recorded into KPIs)

## Outputs

- `e2e/demo.spec.ts` — Playwright smoke covering full demo script
- `REPORT.md` (human-readable)
- `KPIS.pass1.json` (machine-readable, see `CLAUDE.md > §11`)
- Vercel preview URL
- Tag: `mvp-YYYY-MM-DD-HHMM`
- Updated `../INDEX.md` row

## Tasks

0. **Idempotency gate.** If `KPIS.pass1.json` already exists at the
   project root, do NOT run Pass 1 again. Append to `BLOCKER.md`:

   ```
   ## [polish] — Pass 1 already shipped
   - what: KPIS.pass1.json present; oven-s does not run twice.
   - why: the mvp- tag is the snapshot; re-running would overwrite.
   - impact: bake halted before any work happens.
   - workaround: lift to oven-1.0 if growth requires it (see
     docs/FUNDAMENTALS-oven-s.md > Lift-out).
   ```

   Halt the phase. Do not write a fresh `KPIS.pass1.json`, do not
   push, do not tag.
1. Record phase start: `date -u +%s > .oven_phase_polish_start`.
2. Write a Playwright smoke test that walks the entire demo script
   step-by-step. If auth was vendored, use seeded users
   (`admin@demo.example` / `user@demo.example`, password `demo1234`).
   Each demo step = one `test()`. Use `getByRole` with exact names —
   not loose regex.
3. **Actually run** `pnpm test:e2e` against a local Next dev server
   pointed at the live adapter. "Spec written but not run" is NOT
   done. If the adapter cannot be reached (e.g. Sheets quota), log a
   `BLOCKER.md` entry and downgrade phase status — do not claim DoD
   met.
4. Fix every failure. If a failure traces to a real bug, fix the bug
   — not the test.
5. Run Lighthouse on each demo page. Target ≥ 90 across performance,
   a11y, best practices, SEO. Capture the four scores per route.
6. **Vercel deploy.** If `auto_provision.vercel == true`:

   ```bash
   pnpm dlx vercel@latest pull --yes --token "$VERCEL_TOKEN" --environment=preview
   pnpm dlx vercel@latest deploy --token "$VERCEL_TOKEN"
   ```

   Capture the preview URL. If `auto_provision.vercel == false` but a
   GitHub→Vercel integration push has already produced a preview, use
   that URL. Either way: log to BLOCKER if no preview URL is
   reachable.
7. Run the Playwright smoke against the preview URL (not localhost).
8. **Honesty pass before writing REPORT.md**. Run all checks below
   and record counts for `KPIS.pass1.json > convention_violations`:

   ```bash
   # loading skeleton coverage
   find app -name 'loading.tsx' | wc -l                # → missing_loading_tsx (compare vs route count)

   # error boundary coverage
   find app -name 'error.tsx' | wc -l                  # → missing_error_tsx

   # hardcoded UI strings (extend per BRIEF.md > UI Language)
   # oven-s-1.0.2: PCRE2 with negative lookbehind for `=` so arrow-function
   # bodies (`=>X`) no longer match as JSX text. seneca-small Pass 1 had 73
   # hits with ~58 false positives under the old regex.
   rg -P "[A-ZÁ-Úa-zá-úñ]{3,}" app/ components/ --type tsx \
     | rg -v 'lib/copy' \
     | rg -P '(?<!=)>\s*[A-ZÁ-Úa-zá-úñ]'              # → hardcoded_ui_strings

   # swallowed catches (multiline form, only comment-only / empty)
   rg -U "} catch\b[^{]*\{\s*(//[^\n]*\n?\s*)*\}" --type ts --type tsx
                                                       # → swallowed_catches

   # any-type alternation
   rg "\b(?:: any\b|\bas any\b|<any>|Array<any>|: any\[\])" --type ts --type tsx
                                                       # → any_types

   # asset folder hygiene (README.md and LICENSE.txt explicitly allowed)
   find assets -type f \
     | rg -v '\.(svg|png|jpg|jpeg|webp|avif|ico|woff2|woff|otf|ttf|pdf|csv|tsv|json)$' \
     | rg -v '(^|/)README\.md$' \
     | rg -v '(^|/)LICENSE\.txt$' \
     | wc -l                                           # → asset_violations

   # audit-ctx grep (NEW for oven-s)
   rg -U "store\.(insert|update|delete)\([^)]*\)" app/ \
     | rg -v "ctx[,)]" | wc -l                        # → unaudited_writes
                                                       #   AND missing_audit_ctx_in_action
                                                       #   (same number; both fields recorded)

   # adapter leak (NEW for oven-s)
   rg "from \"(@libsql/client|googleapis|@octokit/rest|pocketbase)\"" app/ | wc -l
                                                       # → log to security_findings if >0
   ```

   For non-Latin UI languages, extend the character class per the rules
   in `prompts/04_frontend.md > task 10`. If the language has no rule,
   log a BLOCKER and skip the count (do NOT silently set 0).
9. **Audit-coverage computation** (NEW). Three-step:
   - `writes_total` — count occurrences of `store.insert/update/delete`
     across `app/`:
     ```bash
     rg -U "store\.(insert|update|delete)\(" app/ | wc -l
     ```
   - `writes_audited` — for each invocation site, confirm the line
     includes `ctx`. Difference between the two greps above:
     ```bash
     writes_audited = writes_total - unaudited_writes
     ```
   - `ratio = writes_audited / max(writes_total, 1)`. Floor: `ratio == 1.0`.

   Record under `KPIS.pass1.json > audit_coverage`.
10. **Security pass** — emit `KPIS.pass1.json > security_findings[]`.
    For each: `severity` (high/med/low), `file:line`, `issue`, `fix`.
    Minimum checks (oven-s Pass 1):
    - Adapter leak (any backend-specific import outside `lib/store/`).
    - Public form that calls `store.insert/update/delete` without
      session check OR rate-limit / Turnstile / honeypot — only if
      auth-module was vendored. Public-only s-eggs that allow world
      writes need an explicit BRIEF allowance (logged, not
      auto-failed).
    - `next` version with known CVE.
    - Secrets committed (search `.env*` not gitignored, hardcoded API
      keys).
    - `BRIEF.md > Persistence == jsonrepo` AND no `Threat model >
      GitHub-token surface` row.
11. Compute `KPIS.pass1.json > ui_coverage`:
    - `designed_screens` = `count(ui/screens/*/)`
    - `deployed_routes` = `count(app/**/page.tsx)` (excluding
      `error.tsx`, `loading.tsx`, `not-found.tsx`, and the vendored
      `app/(auth)/**` group routes — those count as auth, not project
      surface)
    - `ratio = deployed_routes / designed_screens`
12. Compute `KPIS.pass1.json > demo`:
    - `steps_planned` = count from `BRIEF.md > Demo script`
    - `steps_verified_playwright` = green tests in `e2e/`
    - `ratio = verified / planned`
13. **Dependency inventory** — capture for `KPIS.pass1.json >
    dependency_inventory[]`:
    - `pnpm list --json --depth=0` → parse package + version.
    - For each, fetch `last_published` from `pnpm view <pkg>
      time.modified` (or read `pnpm-lock.yaml` if offline).
    - Output: `[{ "package": "next", "version": "15.5.x",
      "last_published": "ISO-8601" }, ...]`.
14. Read `.oven_auto_provision.json` and copy into `KPIS.pass1.json >
    run.auto_provision`. Read `lib/store/config.ts > config.backend`
    and copy into `run.persistence`.
15. Compute build time + per-phase durations:

    ```bash
    started=$(cat .oven_start_time)
    started_at=$(cat .oven_started_at)
    finished=$(date -u +%s)
    finished_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    elapsed=$((finished - started))

    plan_seconds=...     # from .oven_phase_plan_start
    infra_seconds=...
    backend_seconds=...
    frontend_seconds=...
    wire_seconds=...
    polish_seconds=$((finished - $(cat .oven_phase_polish_start)))
    ```

    Set `run.wall_clock_seconds`, `started_at`, `finished_at`,
    `phase_durations.*` accordingly.
16. Write `REPORT.md` per `CLAUDE.md > §11`. Include:
    - Persistence tier (`run.persistence`).
    - Auto-provision summary (which were on/off).
    - Demo user credentials (if auth vendored).
    - Honesty-pass summary (incl. `unaudited_writes`).
    - Audit coverage.
    - Link to `KPIS.pass1.json`.
17. Write `KPIS.pass1.json` validating against the schema in
    `CLAUDE.md > §11`. Set:
    - `run.convention_version = "oven-s-1.0"`
    - `run.pass = 1`
    - `run.temperature = "mvp"`
    - `run.tag = "mvp-YYYY-MM-DD-HHMM"`
    - `run.persistence` (from `lib/store/config.ts`)
    - `run.auto_provision` (from `.oven_auto_provision.json`)

    Must be valid JSON. If `KPIS.pass1.json` already existed when this
    phase started, task 0 above halted us.
18. Append a one-line summary row to `../INDEX.md` (with a
    `persistence` column):

    ```
    | <client> | <YYYY-MM-DD> | oven-s-1.0 | 1 | mvp | <repo> | <preview> | <ui_cov_ratio> | <demo_ratio> | <audit_cov_ratio> | <persistence> | <V+T?> | <wall_minutes> | <blockers> | <tag> | KPIS.pass1.json |
    ```

    The `<V+T?>` cell encodes auto-provision compactly: `V` if
    Vercel auto, `T` if Turso auto, `S` if Sheets auto, `-` if none.
    E.g. `V+T`, `V+S`, `-`, `T`.
19. **Git honesty check (oven-s-1.0.2).** Before tagging, prove the
    bake produced a real git artifact, not just files on disk:

    ```bash
    # 1. .git must exist (phase 02 was supposed to bootstrap it).
    if [ ! -d .git ]; then
      echo "BLOCKER: no .git directory — phase 02 git-init step did not run"
      exit 1
    fi

    # 2. Working tree must be clean (every phase commits its own work).
    if [ -n "$(git status --porcelain)" ]; then
      echo "BLOCKER: working tree dirty at polish — phase commits were skipped"
      git status --short  # log to BLOCKER.md
      exit 1
    fi

    # 3. There must be at least one commit.
    if ! git rev-parse HEAD >/dev/null 2>&1; then
      echo "BLOCKER: no commits at all — bake was filesystem-only"
      exit 1
    fi

    # 4. origin must be set.
    if ! git remote get-url origin >/dev/null 2>&1; then
      echo "BLOCKER: no origin remote — tag would be local-only"
      exit 1
    fi
    ```

    Any of those failing → write the BLOCKER entry and **refuse the
    `mvp-` tag**. A tag string in `KPIS.pass1.json > run.tag` without a
    corresponding git ref is exactly the lie this gate catches. (The
    seneca-small Pass 1 actually did init git correctly — the post-mortem
    agent missed it — but the gate is cheap defense-in-depth.)
20. Squash commit, push, tag `mvp-$(date -u +%Y-%m-%d-%H%M)`, push
    tag. **A run without a tag is incomplete.**

## DoD

- Idempotency gate respected.
- **Git honesty check (oven-s-1.0.2) passed**: `.git` exists, working
  tree clean, ≥1 commit, `origin` set and pushed. A `mvp-` tag string
  in `KPIS.pass1.json` without a corresponding git ref fails DoD.
- Playwright smoke **executed** (not just written) — green locally;
  green on preview URL OR BLOCKER logged.
- Lighthouse ≥ 90 on every demo page OR BLOCKER logged. Scores
  recorded in `KPIS.pass1.json`.
- Honesty pass run; counts in `KPIS.pass1.json >
  convention_violations` (including `unaudited_writes`,
  `missing_audit_ctx_in_action`, `asset_violations`).
- `audit_coverage.ratio == 1.0`.
- Security pass run; findings in `KPIS.pass1.json >
  security_findings`.
- `dependency_inventory[]` populated.
- `run.persistence` populated.
- `run.auto_provision.{vercel,turso,sheets}` populated.
- `REPORT.md` and `KPIS.pass1.json` exist; KPIs is valid JSON with
  `pass: 1, temperature: "mvp"`.
- Vercel preview URL captured (auto-provisioned OR via GitHub
  integration OR BLOCKER logged).
- Parent `../INDEX.md` updated with the `persistence` column.
- Tag `mvp-YYYY-MM-DD-HHMM` pushed.

## Commit

`phase: polish — <one-liner>`
