# assets/ — s-egg-min

> Single placeholder logo. That's it. This is intentional —
> minimum hatchable egg.

## Inventory

```
assets/
  README.md      ← this file
  logo.svg       ← single placeholder logo, used in top nav
```

## Mapping

- `logo.svg` — top-nav brand mark on every page (`/`, `/notes`,
  `/admin/users`, etc.). Phase 04 copies to `public/logo.svg`.

## Allowed extensions

Standard oven-s allowlist (oven-s-1.0.1 + 1.0.5 patches):

```
{svg,png,jpg,jpeg,webp,avif,ico,woff2,woff,otf,ttf,pdf,csv,tsv,json}
+ README.md, */LICENSE.txt
```

Polish honesty grep (in `oven-s/prompts/06_polish.md`) confirms zero
banned-extension hits. Floor: `asset_violations == 0`.

## What this fixture deliberately does NOT include

- No fonts (uses system stack via Tailwind defaults).
- No favicon (Phase 04 generates a default Next.js favicon).
- No images beyond the logo.
- No PDFs, no data CSVs.

This minimalism is the test: a brief that requires nothing fancy
should produce a hatched egg without exercising the brittle
asset-handling code paths.
