#!/usr/bin/env bash
# scripts/push-vercel-env.sh — push .env.local secrets to Vercel for all 3 envs.
# Idempotent: removes any existing var first. Uses --value flag (newer CLI)
# to avoid the preview-env git-branch interactive prompt.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

if [ -z "${VERCEL_TOKEN:-}" ]; then
  echo "VERCEL_TOKEN not set" >&2
  exit 1
fi

KEYS=(
  TURSO_DATABASE_URL
  TURSO_AUTH_TOKEN
  AUTH_TURSO_DATABASE_URL
  AUTH_TURSO_AUTH_TOKEN
  SESSION_SECRET
  NEXT_PUBLIC_SITE_URL
)

for k in "${KEYS[@]}"; do
  v=$(grep "^${k}=" .env.local | cut -d= -f2-)
  if [ -z "$v" ]; then
    echo "skip $k (empty)" >&2
    continue
  fi
  for env in production preview development; do
    pnpm dlx vercel@latest env rm "$k" "$env" --yes --token "$VERCEL_TOKEN" >/dev/null 2>&1 || true
    if [ "$env" = "preview" ]; then
      # Empty-string third arg = "all preview branches". Without it the CLI
      # exits with action_required even though it documents this case.
      pnpm dlx vercel@latest env add "$k" "$env" "" --value "$v" --yes --token "$VERCEL_TOKEN" >/dev/null 2>&1 \
        || echo "warn: failed to set $k for $env" >&2
    else
      pnpm dlx vercel@latest env add "$k" "$env" --value "$v" --yes --token "$VERCEL_TOKEN" >/dev/null 2>&1 \
        || echo "warn: failed to set $k for $env" >&2
    fi
  done
  echo "pushed $k"
done
