# oven-s — Pass 1 entry

Sourced from `prompts/00_oven.md` after Pass 1 was selected.

---

You are running the s-MVP bake. Convention version **oven-s-1.0**, pass
**1**, temperature **mvp**. Output: tagged MVP (`mvp-YYYY-MM-DD-HHMM`)
deployed to a Vercel preview, backed by the persistence tier
`BRIEF.md > Persistence` picked.

**First action**: record start timestamps.

```bash
date -u +%s > .oven_start_time
date -u +"%Y-%m-%dT%H:%M:%SZ" > .oven_started_at
```

These feed `KPIS.pass1.json > run.wall_clock_seconds` and `started_at`
at the end of polish. Both files are gitignored.

Per-phase timestamps go in `.oven_phase_<name>_start` (also gitignored).
Each phase records its own start; polish computes `phase_durations`.

**Three inputs only**: `BRIEF.md` (what to build) + `ui/` (how it
looks) + `assets/` (binary inputs). Anything else in the repo is not
context for this bake.

1. Read `CLAUDE.md` end to end. Engineering rules.
2. Read `BRIEF.md` end to end. What to build. If empty or `repo_url`
   missing, write `BLOCKER.md` and halt. Note `Persistence` value
   (default `turso` if missing) and `Audiences / roles` (whether auth
   is needed).
3. Walk `ui/`. Confirm `ui/README.md` exists and lists screens. For
   each `ui/screens/<slug>/index.html`: note the slug, mine for tokens
   (colors, fonts, radii, spacing), copy strings, layout structure,
   component patterns. If a sibling `lib/screens-*.jsx` exists, prefer
   it. Record screen count — this becomes a KPI.
4. Walk `assets/`. Confirm only allowlisted extensions:
   `{svg,png,jpg,jpeg,webp,avif,ico,woff2,woff,otf,ttf,pdf,csv,tsv,json}`.
   Banned hits → `BLOCKER.md > asset violations` + count goes into
   `KPIS.pass1.json > convention_violations.asset_violations`.
5. Anything else in the repo (transcripts, audio, PDFs of meeting
   notes, Slack exports) is NOT context. Ignore. If it looks like a
   missing requirement, log to `BLOCKER.md > possible missing brief
   items` and continue without implementing.
6. Verify git state: `.git` exists, `origin` matches `BRIEF.md >
   repo_url`, push works. If not, fix or halt.
7. Verify `pnpm` is available. `pnpm install` if `package.json` exists;
   otherwise scaffold Next.js per `CLAUDE.md > Default stack` (pinned
   versions, `next@^15.5`, never `next@latest`). Pin
   `package.json > packageManager` to `pnpm@10.x`.
8. Inspect operator env for auto-provision tokens (record decisions —
   phase 02 will use them):
   - `VERCEL_TOKEN` set? → `auto_provision.vercel = true`
   - `TURSO_API_TOKEN` set? → `auto_provision.turso = true` (only if
     persistence is turso, OR auth is needed)
   - `GOOGLE_SERVICE_ACCOUNT_JSON` set? → `auto_provision.sheets =
     true` (only if persistence is sheets)
9. Execute phase prompts in order:
   `prompts/01_plan.md` →
   `prompts/02_infra.md` →
   `prompts/03_backend.md` →
   `prompts/04_frontend.md` →
   `prompts/05_wire.md` →
   `prompts/06_polish.md`.
10. After each phase: run DoD checklist; if green, squash-commit
    (`phase: <name> — <summary>`); push to `origin/main`. If red, fix
    until green or log to `BLOCKER.md`. Each phase records duration into
    `KPIS.pass1.json > run.phase_durations`.
11. End: write `REPORT.md` AND `KPIS.pass1.json` (with `pass: 1,
    temperature: "mvp"`), tag `mvp-$(date -u +%Y-%m-%d-%H%M)`, push tag,
    append a one-line summary to the parent `../INDEX.md`.

Do not ask for confirmation between phases. Do not stop for
non-blocking issues — log them to `BLOCKER.md` and continue.

## DoD (entry-level)

- All six phase DoDs green.
- `KPIS.pass1.json` valid JSON with `pass: 1, temperature: "mvp"`,
  `run.persistence` set, `run.auto_provision.{vercel,turso,sheets}`
  populated.
- Tag `mvp-YYYY-MM-DD-HHMM` pushed.
- Vercel preview URL recorded in `KPIS.pass1.json > run.preview_url`.
- `../INDEX.md` row appended (with `persistence` column).

## Commit

The entry prompt itself does not commit. Commits happen per phase.
