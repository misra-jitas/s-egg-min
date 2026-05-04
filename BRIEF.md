# BRIEF — <client / product name>

> oven-s Pass 1 brief. Single source of truth for what gets built.
> Sections marked **(required)** must be filled before the bake starts.
> Co-written during egg-prep with the client. The oven treats this as
> gospel.

---

## repo_url **(required)**

<https://github.com/owner/repo>

## One-liner **(required)**

<One sentence: what is this and who is it for.>

## Audiences / roles **(required)**

For each role: who they are and the top 3 things they do.

- **<role-name>** — <who> — <what they do>
- ...

> If every role here is `public`, the bake skips auth-module entirely
> (no sign-in, no Turso db for credentials). The moment any non-public
> role appears, phase 02 vendors auth-module and stands up a Turso db
> just for auth (in addition to whatever main-store the brief picks).

## Privacy model **(required)**

Public · private · closed (invite-only) · hybrid. Add nuance.

## Persistence **(required, oven-s-specific)**

Pick one: **turso** · **sheets** · **jsonrepo** · **pocketbase**.

Guidance:

- **turso** — default. Real SQL, edge-replicated, scales to ~1M rows
  comfortably on the free tier. Pick when you want queries, joins, and
  growth headroom.
- **sheets** — pick when an operator must open the data in Google
  Sheets and edit it directly (revision history is the secondary audit
  channel). Caps at ~10k rows usefully; ~600 ms per call.
- **jsonrepo** — pick for read-mostly tiny datasets (≤ 500 rows, near
  zero writes). Reads are µs (bundled at build); writes commit back via
  GitHub API (~1 s). Git history is the audit trail.
- **pocketbase** — override. Self-hosted on a $5 VPS. Single Go binary
  with auth + admin UI. Pick when the client wants to hold the box.

## Entities + relations **(required)**

Each entity: name, key fields, who can read/write, relations to other
entities. Prose, table, or schema sketch — whatever's clearest.

> The infra phase translates this into adapter-specific schema:
> Turso → `CREATE TABLE`, Sheets → tab + header row, jsonrepo →
> `data/<entity>.json` with seed.

## Unidad viva + lifecycle

If there is a "living unit" — the thing that moves through stages and
carries the relationship — name it and list its states with allowed
transitions. Skip if not applicable.

## Key flows **(required)**

3–6 numbered, end-to-end paths a real user walks.

## Design

- **Vibe** (3 adjectives):
- **UI source**: `ui/` (required). The folder MUST contain at least
  `ui/README.md` (screen index) + `ui/screens/<slug>/index.html` for
  every screen referenced in the demo script.
- **Design overrides** (only when `ui/` is silent or wrong): primary,
  accent, neutrals, radius, fonts (display + body).

## Asset references

Filenames the brief refers to in `assets/`. Examples:

- `assets/logo.svg` — used in the top nav, sign-in page, email templates.
- `assets/images/hero.jpg` — landing-page hero.
- `assets/data/seed-locations.csv` — alternative seed source if the
  brief prefers CSV over `demo-data.json`.
- `assets/pdf/terms.pdf` — linked from the footer.

The asset folder is greppable; banned extensions log to
`BLOCKER.md > asset violations`. Allowlist:
`{svg,png,jpg,jpeg,webp,avif,ico,woff2,woff,otf,ttf,pdf,csv,tsv,json}`.

## UI Language **(required)**

Spanish · English · Nahuatl · French · Inuktitut · Cyrillic · CJK ·
other. One per project unless multi-lang is explicitly requested (then
list languages and the default).

The polish phase extends the hardcoded-UI character class for non-Latin
scripts. Default class: `[A-ZÁ-Úa-zá-úñ]`.

## Demo data scope

What to seed so the demo feels alive. Counts + variety. The infra phase
reads `demo-data.json` at the egg root by default; reference any
additional `assets/data/*.csv` here if the brief prefers CSV.

## Demo script **(required)**

5–8 numbered clicks the client will judge you on. Each step: who's
logged in, what they click, what should happen. **Anchor for the entire
bake — every route, action, store call traces back to a step.**

## Stack overrides

Deviation from default (Next.js + Vercel + pnpm + Playwright + chosen
adapter). Leave blank to accept defaults. Sub-sections:

- **Stack additions**: e.g. `posthog`, `umami`.
- **Asset additions**: file extensions outside the allowlist that the
  brief explicitly requests.
- **Adapter override**: if `Persistence: pocketbase`, document the host
  (Fly / Hetzner / Railway / etc.) and the operator-managed env vars
  here.
- **Glasswing on**: `glasswing = on` opts into Pass-2-style SCA/SAST
  checks at polish (otherwise oven-s skips them).

## Threat model (recommended; required if `Persistence: jsonrepo`)

List potential abuse paths. Each row: vector + planned mitigation.

- **Anon-facing paths**: signup, contact form, public catalog.
  Mitigation: rate limit, Turnstile, honeypot.
- **File-upload paths**: <route, MIME allowlist, max size>.
- **GitHub-token surface (jsonrepo only)**: <which routes commit back?
  rate limit + actor logging?>.
- **Service-role usages**: <where any privileged token is needed from
  an anon-facing path; how it's gated>.
- **Open-redirect surface**: <`?next` params, login redirects>.

## Out of scope

Explicit non-goals. Things the bake won't ship even if asked.

## Open questions

Things still undecided. Anything here that isn't resolved by the start
of the bake blocks it.
