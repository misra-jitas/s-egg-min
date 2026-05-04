# DEPLOY-PITFALLS — read before pushing an s-egg to Vercel

> Distilled from the `seneca-small` live deploy (2026-05-03). Every
> pitfall here was discovered live, debugged for ~30 min, and is now
> documented so the next bake doesn't repeat the same dance.
> Convention: **oven-s-1.0.6**.

---

## TL;DR — the 5 things to know

1. **Don't trust `vercel env pull`** to verify env values were saved.
   Sensitive vars (the default for tokens) come back as `""` even when
   correctly set. The runtime sees the real values; you don't.
2. **Use the Vercel dashboard, not the CLI**, to add long token values.
   The CLI's `env add` interacts badly with the `preview` env's
   git-branch prompt and produces duplicates / mangled values for
   anything bigger than ~100 chars.
3. **Never re-derive env from `.env.local`**. After any `vercel env
   pull` (including the implicit one triggered by `blob create-store`),
   `.env.local` may be corrupted. **Always re-mint from authoritative
   sources** (Turso CLI, openssl).
4. **Turso CLI may prompt for browser login** on `db tokens create`,
   even when `TURSO_API_TOKEN` is set. If you hit "You are not logged
   in", run `turso auth login` interactively (browser).
5. **Edit-after-save in the dashboard shows empty values** for
   Sensitive vars. This is by design (write-only). Don't waste time
   re-saving — verify by deploying.

---

## Pitfall 1 — Sensitive env vars and `env pull`

Vercel auto-tags any env var that looks like a credential
(JWT, long random string, anything matching a known token pattern) as
**Sensitive**. Sensitive vars:

- Are encrypted at rest.
- Are **not exposed via `vercel env pull`** (the CLI receives `""`).
- Are **not visible in the dashboard's Edit dialog** after save.
- ARE injected into the runtime correctly.

So if you run:

```bash
pnpm dlx vercel@latest env pull .env.production.tmp --environment=production
cat .env.production.tmp
```

…and see `TURSO_DATABASE_URL=""`, that does **not** mean the env is
unset on Vercel. It means the CLI can't show it to you.

**The only valid verification methods:**

- Deploy and try to use the feature.
- Check the dashboard's env page (the "value present" checkmark/dot, not the field contents).
- SSH into a deployment (Vercel doesn't allow this; skip).

---

## Pitfall 2 — `vercel env add` interactions

The CLI's interactive flow has three landmines:

### a. The `preview` env prompts for Git branch

```bash
printf '%s' "$value" | pnpm dlx vercel env add NAME preview
# → after the value is read, the CLI prompts:
#   "Add NAME to which Git branch? (leave empty for all Preview branches)"
# → with no stdin remaining, the CLI hangs OR uses the next prompt's
#   text as the branch name.
```

**Fix**: send value **plus** an empty line for the branch prompt:

```bash
printf '%s\n\n' "$value" | pnpm dlx vercel env add NAME preview
```

The `\n\n` = value-newline + empty-line-for-branch.

### b. Long values get `WARNING! Value contains newlines`

The CLI emits this warning when stdin contains a literal `\n` in the
value, which can happen if:

- Your `.env.local` source had quoted values like `KEY="\n\nactual_value"`
  (double-quotes preserve `\n` as escape, dotenv expands to real newline).
- You echoed via `echo "$value"` (echo adds `\n`).
- The terminal pasted with line wrapping.

Even if Vercel "accepts" the value with this warning, the saved value
contains the newlines. The runtime libsql client then chokes on
`Invalid URL`.

**Fix**: Web UI is the canonical path for long tokens. CLI is for short
plaintext values like `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.

### c. Pasting into the dashboard sometimes silently fails to save

If your browser has aggressive autofill / form-extension blockers, the
"Save" button may submit but not persist. **Confirmation toast does NOT
prove persistence.** Verify by deploying.

---

## Pitfall 3 — `.env.local` clobbered by `vercel env pull`

The `vercel blob create-store` command (and several others) **automatically
runs `vercel env pull --environment=development`** to inject the new
`BLOB_READ_WRITE_TOKEN` into your local file. **This pull overwrites
every line in `.env.local`** with the production values — which, if
production has Sensitive vars, become `""`.

So this sequence:

```bash
# 1. Operator manually writes clean .env.local with real values
echo "TURSO_DATABASE_URL=libsql://..." > .env.local
echo "TURSO_AUTH_TOKEN=eyJ..." >> .env.local
# (more lines)

# 2. Operator runs migrate + seed — works fine, .env.local has real values
pnpm tsx scripts/migrate.ts
pnpm tsx scripts/seed.ts

# 3. Operator runs blob create-store
pnpm dlx vercel@latest blob create-store seneca-blob
# → IMPLICIT vercel env pull triggered here
# → .env.local now has Production values (which are "" for Sensitive)
# → all the real values you wrote are GONE

# 4. Operator wonders why nothing works
```

**Fix (recovery)**: re-mint from authoritative sources, never from
`.env.local`:

```bash
TURSO_DATABASE_URL=$(turso db show <db-name> --url)
TURSO_AUTH_TOKEN=$(turso db tokens create <db-name>)
# ... etc
```

**Fix (prevention)**: snapshot `.env.local` before any vercel command:

```bash
cp .env.local .env.local.bak
pnpm dlx vercel@latest blob create-store ...
diff .env.local .env.local.bak  # see what got clobbered
```

---

## Pitfall 4 — Turso CLI auth modes

`TURSO_API_TOKEN` env var works for **read-only** commands like
`turso db list`, `turso db show`. But `turso db tokens create`
(generates new auth tokens for db connections) **may require
interactive auth** depending on CLI version.

If you see:

```
Error: You are not logged in, please login with turso auth login
```

…even though `TURSO_API_TOKEN` is set, do this:

```bash
unset TURSO_API_TOKEN
turso auth login         # opens browser
# Sign in with GitHub
turso db tokens create <db-name>   # works now
```

After login, the browser-cached session is used. You can re-export
`TURSO_API_TOKEN` to your shell rc; it'll still be useful for
non-interactive read commands and for the bake's auto-provision flow.

---

## Pitfall 5 — Other gotchas (one-liners)

- **CSP `script-src 'self'`** blocks Next.js hydration scripts → white
  screen. Pass-1 fix: relax to `'unsafe-inline'` + `'unsafe-eval'` in
  `next.config.security.mjs`. Pass-2 fix: nonce middleware. (Phase 02
  task 8 already does the relaxation in oven-s-1.0.5.)
- **Manual `@font-face` self-host** 404s when operator forgets to
  deposit `.woff2` files. Use `next/font/google` instead. (Phase 04
  defaults to this in oven-s-1.0.5.)
- **`pnpm tsx scripts/...` fails** if `tsx` not in devDeps. Template
  ships it (oven-s-1.0.4).
- **`scripts/*.ts` need `import "dotenv/config"`** at the top, or env
  isn't loaded. Phase 02 task 5 mandates it (oven-s-1.0.4).
- **Vercel CLI subcommand** is `blob create-store`, NOT the older
  `blob store add`. (Phase 02 task 5e in oven-s-1.0.4.)

---

## The recovery script (when env gets corrupted)

Drop-in. Idempotent. Safe to run any time `.env.local` and Vercel
Production env have drifted.

```bash
#!/usr/bin/env bash
# scripts/recover-env.sh — re-mint from authoritative sources.
set -euo pipefail

PROJECT_SLUG="${1:?project slug required, e.g. seneca-small}"

cd "$(git rev-parse --show-toplevel)"
cp .env.local ".env.local.recovery.$(date +%s)"

echo "→ regenerating Turso tokens (idempotent)..."
TURSO_DATABASE_URL=$(turso db show "${PROJECT_SLUG}-data" --url)
TURSO_AUTH_TOKEN=$(turso db tokens create "${PROJECT_SLUG}-data")
AUTH_TURSO_DATABASE_URL=$(turso db show "${PROJECT_SLUG}-auth" --url)
AUTH_TURSO_AUTH_TOKEN=$(turso db tokens create "${PROJECT_SLUG}-auth")
SESSION_SECRET=$(openssl rand -hex 32)

echo "→ pulling BLOB token from Vercel (managed there)..."
pnpm dlx vercel@latest env pull .env.blob.tmp --environment=production
BLOB_READ_WRITE_TOKEN=$(grep '^BLOB_READ_WRITE_TOKEN=' .env.blob.tmp | cut -d= -f2- | tr -d '"')
rm .env.blob.tmp

echo "→ writing clean .env.local..."
cat > .env.local <<EOF
NEXT_PUBLIC_SITE_URL=http://localhost:3000
TURSO_DATABASE_URL=$TURSO_DATABASE_URL
TURSO_AUTH_TOKEN=$TURSO_AUTH_TOKEN
AUTH_TURSO_DATABASE_URL=$AUTH_TURSO_DATABASE_URL
AUTH_TURSO_AUTH_TOKEN=$AUTH_TURSO_AUTH_TOKEN
SESSION_SECRET=$SESSION_SECRET
BLOB_READ_WRITE_TOKEN=$BLOB_READ_WRITE_TOKEN
EOF

echo "→ printing values for Vercel dashboard paste..."
for k in TURSO_DATABASE_URL TURSO_AUTH_TOKEN AUTH_TURSO_DATABASE_URL AUTH_TURSO_AUTH_TOKEN SESSION_SECRET; do
  echo
  echo "============ $k ============"
  grep "^${k}=" .env.local | cut -d= -f2-
done

cat <<EOF

✓ .env.local restored from authoritative sources.

Next steps:
  1. Open https://vercel.com/<team>/${PROJECT_SLUG}/settings/environment-variables
  2. Delete the 5 broken entries (TURSO_*, AUTH_TURSO_*, SESSION_SECRET)
  3. Re-add each with all 3 envs ticked, paste from the values above.
     (Don't re-save and re-edit — saved Sensitive values appear empty
     in the Edit dialog by design.)
  4. pnpm dlx vercel@latest deploy --prod
  5. Try sign-in. If it works, env is clean.
EOF
```

Save this to `scripts/recover-env.sh` in your egg, `chmod +x` it, run
when env corruption strikes again.
