# BRIEF.delta — STUB (oven-s does not currently run Pass 2)

> oven-s Pass 2 / Beta1 is reserved namespace. The current convention
> (`oven-s-1.0`) does not execute it.
>
> If your hatched s-egg has outgrown the small-data tier, **lift it to
> oven-1.0** rather than retrofitting Pass 2 here. The lift procedure
> lives at `../docs/FUNDAMENTALS-oven-s.md > Lift-out`.
>
> If you commit a non-empty `BRIEF.delta.md` to an s-egg, the entry
> prompt (`prompts/00_oven.md`) will halt with a BLOCKER pointing at
> the lift procedure. Do not bake.

---

## Lift trigger checklist

You probably want oven-1.0 if any of these are true:

- [ ] Row count in any entity is approaching or past ~10 k.
- [ ] Multiple operators write concurrently and you've seen lost edits.
- [ ] A compliance review is asking for RLS, audit retention beyond 12
      months, or per-row access policies.
- [ ] Free-tier limits on Turso / Sheets / GitHub Contents API are
      visibly close.
- [ ] You need a real Pass-2 Glasswing pass (SCA + SAST + adversarial
      Playwright + email ping).

If two or more of these are checked, lift. Don't keep adding bandages.

## Lift procedure (cross-link)

See `../docs/FUNDAMENTALS-oven-s.md > Lift-out: oven-s → oven-1.0`.
Summary:

1. Bake the project under `../oven/` from a fresh clone.
2. Write a real `BRIEF.delta.md` against the oven-1.0 template (with a
   Threat model section — required for Pass 2).
3. Run `scripts/lift-audit.ts` to import this s-egg's audit log into
   `auth_audit_log`.
4. Run oven-1.0 Pass 2 for the Beta1 tag.

Tag chain in `INDEX.md`: `mvp-…` (this s-egg, persistence column shows
turso/sheets/jsonrepo) → `mvp-…` (oven-1.0 fresh, persistence shows
supabase) → `beta1-…`.
