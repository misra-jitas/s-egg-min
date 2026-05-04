# oven-s — small oven, same egg, lighter bake

> Sibling to `../oven/`. Convention version: **oven-s-1.0**.
> Spec lives at `../docs/FUNDAMENTALS-oven-s.md`. Read before
> modifying.

The big oven (`oven-1.0`) ships near-production apps backed by Supabase.
**oven-s** ships the same egg shape backed by a smaller persistence
tier: **Turso (libSQL)**, **Google Sheets**, or **JSON-in-repo** —
chosen by `BRIEF.md > Persistence`. Same brief format. Same UI export.
Same six phases. Same KPIs. No separate DB instance.

Goal: an s-egg hatches all the way to a live Vercel preview from one
unattended bake, with no day-side clicking.

## Three inputs only

- **`BRIEF.md`** — what to build. Co-written with the client.
- **`ui/`** — how it looks. Source-level HTML/CSS/JS folder (typically a
  Claude Design export). One subfolder per screen.
- **`assets/`** — binary inputs. Logos, fonts, sample images, brand PDFs,
  seed CSVs. Strict allowlist (see `assets/README.md`).

That's it. No transcripts, no audio, no PDFs of meeting notes, no Slack
exports. The oven treats `BRIEF.md` + `ui/` + `assets/` as the entire
universe. Everything else in the repo is ignored.

The reusable user-manager (`auth-module/`) is vendored from the parent
repo at phase 02 — but only when `BRIEF.md > Audiences / roles` lists
roles other than `public`. Public-only s-eggs ship without auth.

## How it works

**Egg-prep (mostly env, not clicks):**

```bash
# One-time, on the operator's machine:
export VERCEL_TOKEN=...                    # auto-create + link Vercel project
export TURSO_API_TOKEN=...                 # auto-create Turso db (if persistence=turso)
export GOOGLE_SERVICE_ACCOUNT_JSON=...     # auto-create spreadsheet (if persistence=sheets)
export GITHUB_TOKEN=...                    # required for jsonrepo writes

# Per egg:
./scripts/new-s-egg.sh <project-slug>
cd <project-slug>

# Co-write BRIEF.md (set Persistence: turso | sheets | jsonrepo)
# Drop UI export into ui/screens/ + ui/tokens/
# Drop logo / fonts / sample images into assets/
# List screens in ui/README.md
git add . && git commit -m "feat: project egg" && git push
```

**Bake:**

```
claude --dangerously-skip-permissions "$(cat prompts/00_oven.md)"
```

The agent reads `CLAUDE.md` (engineering rules) + `BRIEF.md` (what) +
`ui/` (look) + `assets/` (binaries), then walks `prompts/01 → 06`
unattended. Output: tagged MVP (`mvp-YYYY-MM-DD-HHMM`) + Vercel preview
URL + `KPIS.pass1.json` + `REPORT.md`.

**Hatched:** Read `REPORT.md` + `KPIS.pass1.json` + `BLOCKER.md`. Walk
the Vercel preview. The polish phase has already pushed the tag and
added a row to the parent `../INDEX.md`.

## File map

```
CLAUDE.md            # engineering rules. SOURCE OF TRUTH for HOW. oven-s-1.0.
BRIEF.md             # Pass 1 brief skeleton. SOURCE OF TRUTH for WHAT.
BRIEF.delta.md       # (stub) Pass 2 brief — oven-s Pass 2 is reserved.
ui/                  # SOURCE OF TRUTH for LOOK
  README.md          # screen index → routes
  tokens/            # colors / typography / spacing
  screens/<slug>/index.html
assets/              # SOURCE OF TRUTH for BINARY INPUTS
  README.md          # allowlist + denylist (greppable by polish)
demo-data.json       # seed data, adapter-translates at infra phase
lib/
  store/             # the agnostic persistence adapter
    types.ts         # OvenStore interface + Row / Filter / Patch / AuditCtx
    index.ts         # factory: chooses backend from env / brief
    audit.ts         # append-only audit log helper
    turso.ts         # libSQL adapter
    sheets.ts        # Google Sheets adapter
    jsonrepo.ts      # JSON-in-repo adapter (writes via GitHub API)
prompts/
  00_oven.md         # entry — picks Pass 1 (Pass 2 is stubbed)
  00_bake.md         # Pass 1 entry
  01_plan.md         # PLAN.md from BRIEF + ui/ + assets/
  02_infra.md        # Next.js scaffold + adapter wire + auto-provision
  03_backend.md      # server actions, zod, audit-ctx wiring
  04_frontend.md     # tokens from ui/, screens, copy.ts, asset wiring
  05_wire.md         # nav, role gating (if auth), error states
  06_polish.md       # Playwright (run!), Lighthouse, deploy, REPORT + KPIs, mvp- tag
  pass2/             # STUB — reserved for future oven-s Pass 2
    README.md
auth-module/         # vendored from ../oven/auth-module/ at egg-create time
  README.md          # how the vendoring works + how to keep in sync
.env.example         # env var names (no values)
vercel.json          # framework: nextjs (prevents Vercel mis-detect)
.gitignore
package.json         # pinned: next ^15.5, react ^19, pnpm 10.x
scripts/
  new-s-egg.sh       # bootstrap a new project from this template
  sync-auth-module.sh# rsync ../oven/auth-module/ → ./auth-module/
```

## End-of-bake artifacts

- `REPORT.md` — Built / Skipped / Demo / Honesty pass / Issues /
  Next-bake TODOs / Preview / Tag.
- `KPIS.pass1.json` — machine-readable. UI coverage, demo verification,
  audit coverage, Lighthouse, convention violations, security findings,
  dependency inventory, blockers count. Schema in `CLAUDE.md > §11`.
- `BLOCKER.md` — every blocker logged with what / why / impact /
  workaround. Committed (not gitignored).
- Tag `mvp-YYYY-MM-DD-HHMM` pushed.
- One-line summary appended to `../INDEX.md` (with `persistence` column).

## Default stack

Next.js (pinned `^15.5`) · TypeScript · Tailwind · shadcn/ui · `OvenStore`
adapter (turso / sheets / jsonrepo) · Vercel · Playwright · Resend
(optional). Override per project in `BRIEF.md > Stack overrides`.

Package manager: **pnpm**, pinned via `package.json > packageManager`.
Lockfile committed.

User management: **brief-driven**. Vendored from `auth-module/` at phase
02 only when `BRIEF.md > Audiences / roles` includes roles beyond
`public`. Demo admin + demo user seeded via `auth_create_demo_user`
(deterministic on every fresh hatch).

## Convention version

See `../docs/CHANGELOG.md`. Current: **oven-s-1.0**.
