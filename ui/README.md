# ui/ — design source for the s-egg

> The ONLY source of design. Source-level HTML/CSS/JS folder, typically a
> Claude Design export.

## Layout

```
ui/
  README.md                 # this file — the screen index
  tokens/
    colors.css              # or tokens.json — palette, accent, neutrals
    typography.css          # font-family, scale, line-height
    spacing.css             # spacing scale, radii, shadows
  screens/
    <screen-slug>/
      index.html            # the screen markup
      notes.md              # optional: behavior notes
  lib/                      # optional, for React-bundle exports
    screens-*.jsx
```

## Screen index

List every screen below. Each row maps `ui/screens/<slug>/` to a brief
flow (or auth route) and to the resulting Next.js `app/<route>/page.tsx`.

| Screen slug | Brief flow | Route (app/...) | Notes |
|-------------|------------|------------------|-------|
| (fill in)   | (fill in)  | (fill in)        |       |

## Conflict rules

- If `ui/` and `BRIEF.md` disagree on design, **brief wins**. Phase 01
  logs the conflict to `PLAN.md > Conflicts`.
- If a brief flow has no matching screen, phase 04 improvises a layout
  from `ui/tokens/*` + the closest existing screen, and logs to
  `PLAN.md > UI gaps`. The bake does NOT halt.
- Inline `style={{}}` from React-bundle exports is converted to Tailwind
  utilities + token CSS vars during phase 04.

## Token KPI

`count(ui/screens/*/) → KPIS.pass1.json > ui_coverage.designed_screens`.
The polish phase compares against `count(app/**/page.tsx)` (excluding
`error.tsx`, `loading.tsx`, `not-found.tsx`, and the vendored
`app/(auth)/**`) to compute `ui_coverage.ratio`.
