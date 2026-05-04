# assets/ — binary inputs for the s-egg

> The ONLY source of binary inputs. Strict allowlist.

## Allowed extensions

- `logo.{svg,png,webp}` — brand mark.
- `favicon.{ico,svg,png}` — favicon source.
- `fonts/*.{woff2,woff,otf,ttf}` — self-hosted fonts. License in
  `assets/fonts/LICENSE.txt` is required.
- `images/*.{jpg,jpeg,png,webp,avif,svg}` — sample/demo images, hero
  visuals, illustrations.
- `pdf/*.pdf` — brand documents the app needs to render or link to
  (ToS, privacy policy templates, sample brochures).
- `data/*.{csv,tsv,json}` — alternative seed source if the brief
  prefers CSV over `demo-data.json`.
- `README.md` and `*/LICENSE.txt` — documentation and license files
  are explicitly allowed (this README itself, plus `fonts/LICENSE.txt`).

## Banned

- Audio (`*.mp3`, `*.wav`, `*.m4a`) — unless the brief explicitly
  whitelists it under `Stack overrides > Asset additions`.
- Video (`*.mp4`, `*.mov`, `*.webm`) — same rule.
- Meeting transcripts in any extension. The agent does not read them.
- Whole datasets larger than 25 MB. Use a brief reference to an external
  URL instead.
- Anything not enumerated above.

## Greppable

The polish phase counts banned-extension hits with:

```bash
find assets -type f \
  | rg -v '\.(svg|png|jpg|jpeg|webp|avif|ico|woff2|woff|otf|ttf|pdf|csv|tsv|json)$' \
  | rg -v '(^|/)README\.md$' \
  | rg -v '(^|/)LICENSE\.txt$' \
  | wc -l
```

The result is written to `KPIS.pass1.json >
convention_violations.asset_violations`. Pass-1 floor:
`asset_violations == 0`.

> **Note (oven-s-1.0.1 patch)**: prior to this patch, `assets/README.md`
> itself counted as a violation because `.md` wasn't on the allowlist
> and there was no exception. The two `rg -v` lines above whitelist
> `README.md` and `LICENSE.txt` files at any depth.
