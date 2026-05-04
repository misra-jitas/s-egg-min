# oven-s — Phase 01 — Plan

## Inputs

- `BRIEF.md` (only source of requirements; includes new `Persistence`
  field)
- `ui/` (only source of design)
- `assets/` (only source of binary inputs)
- `demo-data.json` (seed source — entities + initial rows)

## Outputs

- `PLAN.md`

## Tasks

1. Record phase start: `date -u +%s > .oven_phase_plan_start`.
2. Extract from `BRIEF.md`: roles, entities, lifecycle (if any), demo
   script, UI language, privacy model, demo data scope, asset
   references, **persistence tier** (default `turso` if missing),
   threat model (if present), out of scope.
3. Walk `ui/`:
   - Read `ui/README.md` for the screen index.
   - For each `ui/screens/<slug>/index.html`: note slug, extract design
     tokens (colors, fonts, radii, spacing), record copy strings,
     identify component patterns.
   - If `ui/lib/screens-*.jsx` exists, prefer the JSX over HTML when
     porting.
   - Read `ui/tokens/*` if present — these are authoritative for design
     tokens.
   - Record `count(ui/screens/*/) → designed_screens` (a KPI).
4. Walk `assets/`:
   - Confirm every file extension is in the allowlist.
   - Banned hits → `BLOCKER.md > asset violations`.
   - Cross-check `BRIEF.md > Asset references` against the actual
     folder. Missing files → log to `PLAN.md > Asset gaps`.
5. **Persistence-aware mapping** — produce the demo→deliverables table
   with an extra column for the chosen adapter:

   | Demo step | Route | Action | Store calls | UI screen | Asset(s) | Notes |

   "Store calls" lists `store.list("entity")` /
   `store.insert("entity", row, ctx)` etc. Every demo step must trace
   to a row. Steps without a matching UI screen → `PLAN.md > UI gaps`.
6. **Schema sketch from `BRIEF.md > Entities + relations` AND
   `demo-data.json`**. For each entity:
   - List columns + types (use the `Migration` shape from
     `lib/store/types.ts`).
   - Note which adapter the schema is being translated to:
     - `turso` → `CREATE TABLE` migration step
     - `sheets` → `ensure_sheet_tab` migration step (one tab per entity)
     - `jsonrepo` → `ensure_json_file` migration step
     (`data/<entity>.json`)
   - Plus the audit table for the current month
     (`audit_YYYY_MM`).
7. Produce route map (`app/` paths) and component inventory (shadcn/ui
   list + custom).
8. **Auth routes**: only if `BRIEF.md > Audiences / roles` includes any
   role beyond `public`. Then list `(auth)/sign-in`, `sign-up`,
   `forgot-password`, `reset-password`, `verify-email`, `sign-out`,
   `auth/callback` and tag `[from auth-module]`. Otherwise skip — no
   auth this bake.
9. Identify parallelizable units within each upcoming phase, list in
   `PLAN.md > Parallelization`.
10. If `ui/` design conflicts with `BRIEF.md > Design overrides`, the
    brief wins. Log to `PLAN.md > Conflicts`.
11. Record phase end and compute `KPIS.pass1.json >
    run.phase_durations.plan_seconds` (write to a stash file; polish
    reads it).

## DoD

- `PLAN.md` exists.
- Every demo script step has a row in the demo→deliverables table with
  store calls listed.
- Every entity in `BRIEF.md` AND in `demo-data.json` appears in the
  schema sketch with adapter-specific migration step type.
- Every `ui/screens/*/` slug appears as a row in the route map (subject
  to conflict-resolution: brief wins).
- Every `BRIEF.md > Asset references` filename has a matching path in
  `assets/`, or is logged in `PLAN.md > Asset gaps`.
- `designed_screens` count recorded for KPIs.
- Auth routes listed with `[from auth-module]` tag IF brief earns auth;
  otherwise the plan explicitly states "no auth this bake".
- Persistence value recorded in `PLAN.md > Persistence` (one of turso /
  sheets / jsonrepo / pocketbase).
- Conflicts explicitly resolved or logged.

## Commit

`phase: plan — <one-liner>`
