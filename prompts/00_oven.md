# oven-s entry prompt

Paste this into `claude --dangerously-skip-permissions` to start a bake.

The s-oven runs one Pass by default. This prompt verifies that and hands
off to the Pass-1 entry. Pass 2 is reserved namespace — see lift-out
in `../docs/FUNDAMENTALS-oven-s.md`.

---

You are running an oven-s bake for this repo. Convention version
**oven-s-1.0**.

**First action**: detect whether Pass 1 has already shipped, and whether
a delta brief is present.

```bash
have_pass1=0; [ -f KPIS.pass1.json ] && have_pass1=1
have_delta=0; [ -s BRIEF.delta.md ] && have_delta=1   # -s: non-empty
```

Decision rules:

1. **Pass 1** — `KPIS.pass1.json` does NOT exist. Source
   `prompts/00_bake.md` and follow it end to end.
2. **Halt — already shipped, no delta** — `KPIS.pass1.json` exists and
   `BRIEF.delta.md` is missing or empty. The `mvp-` tag is the immutable
   snapshot. Append to `BLOCKER.md`:

   ```
   ## [oven-s] — already shipped
   - what: KPIS.pass1.json present; nothing to bake.
   - why: oven-s does not run Pass 2; the mvp- tag is the snapshot.
   - impact: bake halted before any work happens.
   - workaround: if the s-egg has outgrown the small-data tier, lift to
     oven-1.0 per docs/FUNDAMENTALS-oven-s.md > Lift-out. Otherwise no
     action needed.
   ```

   Stop.

3. **Halt — Pass 2 not supported here** — `BRIEF.delta.md` is present
   AND non-empty. Append to `BLOCKER.md`:

   ```
   ## [oven-s] — Pass 2 not supported
   - what: BRIEF.delta.md present, but oven-s Pass 2 is reserved
     namespace (prompts/pass2/ is a stub).
   - why: small-data tier graduates by lifting to oven-1.0, not by
     rebaking in place.
   - impact: bake halted.
   - workaround: follow docs/FUNDAMENTALS-oven-s.md > Lift-out. Do NOT
     edit prompts/pass2/ to fill the stub.
   ```

   Stop.

**Three inputs only**: `BRIEF.md` + `ui/` + `assets/`. Anything else in
the repo is not context for this bake.

After the decision:

- Read `CLAUDE.md` end to end. These are the engineering rules.
- Read `BRIEF.md` end to end. If empty or `repo_url` missing, write
  `BLOCKER.md` and halt.
- Walk `ui/`. Confirm `ui/README.md` exists and lists screens.
- Walk `assets/`. Confirm only allowlisted extensions
  (`{svg,png,jpg,jpeg,webp,avif,ico,woff2,woff,otf,ttf,pdf,csv,tsv,json}`).
  Banned-extension hits go to `BLOCKER.md > asset violations`; the
  count is recorded later in `KPIS.pass1.json >
  convention_violations.asset_violations`.
- Anything else in the repo (transcripts, audio, PDFs of meeting notes,
  Slack exports, Notion dumps) is NOT context. Ignore.

Then source `prompts/00_bake.md` and follow it.

Do not ask for confirmation between phases. Do not stop for non-blocking
issues — log them to `BLOCKER.md` and continue.
