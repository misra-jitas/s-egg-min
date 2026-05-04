# s-egg-min — minimum hatchable test fixture

> Self-contained brief + ui + assets + demo-data for the smallest
> possible oven-s egg. Used to validate the full pipeline
> (bootstrap → bake → push to Vercel → live with auth + admin
> user-mgmt working) without manual surgery.
>
> If you can't hatch this in 2 attempts max, the template has a bug
> worth fixing in oven-s-1.0.7+.

---

## What's in here

```
tests/s-egg/
  README.md              ← this file (how to use the fixture)
  BRIEF.md               ← the minimum brief (1 entity, 2 roles, admin user-mgmt)
  ui/
    README.md            ← screen index + porting rules
    index.html           ← all 4 mock screens stacked
  assets/
    README.md            ← inventory + allowlist
    logo.svg             ← single placeholder logo
  demo-data.json         ← 1 admin user + 1 seed note
```

---

## How to use it (operator: 2-step)

### 1. Bootstrap a fresh egg

```bash
# Tokens in shell (one-time, persistent in ~/.bashrc)
export VERCEL_TOKEN=...           # https://vercel.com/account/tokens
export TURSO_API_TOKEN=...        # turso auth api-tokens mint min-bake

# Bootstrap from the oven-s template
cd /home/w/Documents/webmaster/appbake/oven-s
./scripts/new-s-egg.sh s-egg-min
```

The script creates `appbake/s-egg-min/` (or wherever `new-s-egg.sh`
puts it) with the full template scaffold: `lib/store/`, `prompts/`,
`auth-module/`, `package.json`, `vercel.json`, etc. Plus it git-inits,
runs `gh repo create` if available, runs `vercel link` if
`VERCEL_TOKEN` is set, runs `turso db create` if `TURSO_API_TOKEN`
is set.

### 2. Copy the fixture content into the new egg

```bash
FIXTURE=/home/w/Documents/webmaster/appbake/oven-s/tests/s-egg
EGG=/home/w/Documents/webmaster/appbake/s-egg-min   # adjust if new-s-egg.sh used a different path

cp $FIXTURE/BRIEF.md         $EGG/BRIEF.md
cp -R $FIXTURE/ui/.          $EGG/ui/
cp -R $FIXTURE/assets/.      $EGG/assets/
cp $FIXTURE/demo-data.json   $EGG/demo-data.json
```

### 3. Bake

```bash
cd $EGG
git add . && git commit -m "feat: s-egg-min ready for bake" && git push
claude --dangerously-skip-permissions "$(cat prompts/00_oven.md)"
```

Walk away. Come back to:

- `REPORT.md`, `BLOCKER.md`, `KPIS.pass1.json` written
- Tag `mvp-YYYY-MM-DD-HHMM` pushed
- Vercel preview URL live
- 13 routes shipped (8 vendored auth + 5 project)
- Admin can sign in at `admin@demo.example / demo1234`
- Admin can create a second user at `/admin/users`
- New user can sign in and reach `/notes` but is blocked from `/admin/*`

If any of those fail, the failure is the oven-s patch we're hunting.

---

## What success looks like

End-to-end without manual surgery means **every step in this
checklist passes on the first try, no operator-side fixes needed**:

- [ ] `new-s-egg.sh` exits cleanly with all auto-provision steps green
- [ ] `git push` works (repo created, author email accepted by Vercel)
- [ ] `claude --dangerously-skip-permissions` finishes without prompting
- [ ] `pnpm build` clean inside the bake
- [ ] Closure files written: REPORT, BLOCKER, KPIS, PLAN
- [ ] Tag `mvp-*` pushed (real git ref, not a string)
- [ ] All 5 env vars present on Vercel Production (no manual paste)
- [ ] Vercel deploy succeeds first try (no white screen, no 500)
- [ ] Sign-in works on the live preview URL
- [ ] Admin can create a new user via `/admin/users`
- [ ] New user signed in cannot reach `/admin/users`
- [ ] Playwright e2e covers all 5 demo steps + admin user-mgmt + role gating
- [ ] All KPI floors green (audit_coverage=1.0, missing_home_sections=0,
      asset_violations=0, etc.)

Anything ❌ → one row in the run's friction log.

---

## Friction log template

After each run, capture in `RUN-N-FRICTION.md` (sibling to this
README):

```markdown
# Run N — friction log

## Things that needed manual surgery
1. ...
2. ...

## Things that ALMOST broke (warnings, near-misses)
1. ...

## Patches to add to oven-s-1.0.7+
1. ... (bug; what to change in which file)
2. ...

## How long it took
- Bootstrap: X min
- Bake: X min
- Deploy: X min
- Total: X min (target: < 60 min for run 2)
```

Run 1 is the diagnostic. Run 2 should be the proof — if friction
remains in run 2, run 3.

---

## Why this fixture is so minimal

The test isolates **pipeline bugs** from **content complexity bugs**.
A real client egg (seneca, timesapace) mixes both — when something
breaks, you don't know if it's the template or the brief's fault.
This fixture is a known-good content profile: any failure is the
template's fault. Fast feedback loop.

If oven-s-1.0.7 ships clean here, real client eggs will inherit the
fix.
