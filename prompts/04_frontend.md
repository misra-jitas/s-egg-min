# oven-s — Phase 04 — Frontend

## Inputs

- `PLAN.md > Design tokens, route map, component inventory`
- `ui/` — design source (tokens, screens, copy)
- `assets/` — binary inputs (logos, fonts, images, sample data, brand
  PDFs)
- `BRIEF.md > UI Language`, `BRIEF.md > Design overrides`,
  `BRIEF.md > Asset references`

## Outputs

- `styles/tokens.css` — CSS variables
- `tailwind.config.ts` — extended with token references
- `app/layout.tsx` + per-route layouts
- `app/<route>/page.tsx` for every planned screen
- `components/<Domain>/*.tsx` — shared components
- `components/ui/*` — shadcn/ui (only what's in inventory)
- `lib/copy.ts` (single language) or `messages/<lang>.json` (multi)
- `public/*` — assets copied/optimized from `assets/`

## Tasks

1. Record phase start: `date -u +%s > .oven_phase_frontend_start`.
2. Apply design tokens from `ui/tokens/*` (authoritative). If
   `BRIEF.md > Design overrides` contains values, those override `ui/`.
   Document the resolved tokens in `styles/tokens.css`.
3. **CSS @import hygiene**: in `app/globals.css`, all `@import "..."`
   lines must come BEFORE `@tailwind` directives. Modern bundlers
   (Turbopack) reject otherwise. If auth was vendored, also `@import`
   `styles/auth.css` so the auth forms inherit the project's tokens.
4. Install only the shadcn/ui components from
   `PLAN.md > Component inventory`. Don't pull in unused components.
5. **Asset wiring**:
   - Copy / optimize allowed assets from `assets/` into `public/`.
     Preserve filenames referenced in `BRIEF.md > Asset references`.
   - **Fonts (oven-s-1.0.4)**: prefer `next/font/google` over manual
     `.woff2` self-hosting. Next downloads + self-hosts at build time;
     no `assets/fonts/*.woff2` needed, no broken 404s when the
     operator forgets to deposit the files.

     If `BRIEF.md > Design > Display font` and `Body font` are both
     on Google Fonts (e.g. Fraunces, Inter, Playfair Display, Lora,
     DM Sans, etc.), wire them in `app/layout.tsx`:

     ```ts
     import { Fraunces, Inter } from "next/font/google";
     const fraunces = Fraunces({ subsets: ["latin"], display: "swap", variable: "--font-fraunces" });
     const inter    = Inter({    subsets: ["latin"], display: "swap", variable: "--font-inter" });

     export default function RootLayout({ children }) {
       return <html className={`${fraunces.variable} ${inter.variable}`}>...</html>;
     }
     ```

     And in `app/globals.css`:
     ```css
     :root {
       --font-display: var(--font-fraunces, "Iowan Old Style"), Georgia, serif;
       --font-body:    var(--font-inter, -apple-system), "Segoe UI", system-ui, sans-serif;
     }
     ```

     Do NOT generate `@font-face` rules pointing at `/fonts/*.woff2`
     unless the brief explicitly requires self-hosted fonts AND the
     operator has confirmed the files are in `assets/fonts/`. The
     seneca-small bake shipped with broken `@font-face` URLs and
     404'd in production.

     **Only fall back to manual self-host** when:
     - Brief specifies a font NOT on Google Fonts.
     - `assets/fonts/*.woff2` files exist + `assets/fonts/LICENSE.txt`
       exists (BLOCKER if license missing).
     Then copy to `public/fonts/`, declare `@font-face`, reference.
   - Sample images: copy `assets/images/*` to `public/images/`. Use
     `next/image` with correct `width`/`height`.
   - Brand PDFs: copy `assets/pdf/*` to `public/pdf/` if linked.
   - Seed CSVs / JSONs: stay in `assets/data/`; consumed by the seed
     script in phase 02 if the brief preferred CSV over
     `demo-data.json`.
6. Build screens in order of demo script — highest-leverage routes
   first.
7. **For each route, port from `ui/`**:
   - If `ui/lib/screens-*.jsx` exists for the slug, port from JSX.
   - Otherwise read `ui/screens/<slug>/index.html`, lift its layout
     into `app/<route>/page.tsx`.
   - Adapt class names to Tailwind utilities + token vars.
   - Pull copy strings into `lib/copy.ts` / `messages/<lang>.json`.
   - Replace `window.useApp` / `MockData` / `navigate` with Next.js
     equivalents (server-component fetch via `getStore().list(...)` +
     server actions + `next/link`).
   - If a demo step has no matching `ui/screens/`, improvise from
     tokens + similar screens (and log to `PLAN.md > UI gaps`).
8. **Wire to backend (via the store)**:

   ```tsx
   // app/locations/page.tsx (server component)
   import { getStore } from "@/lib/store";

   export default async function LocationsPage() {
     const locations = await getStore().list("locations", { limit: 50 });
     // ...render
   }
   ```

   Mutations call server actions from phase 03 (which include `ctx`).
   No store imports in client components.
9. Every routed segment has:
   - **`loading.tsx`** — Skeleton component, not full-page spinner.
   - **`error.tsx`** — friendly message + retry button.
   - **Empty state** in the page itself — friendly message + primary
     CTA when the data set is empty.
10. Copy: pull every UI string from `lib/copy.ts` or
    `messages/<lang>.json`. Missing keys → fall back to source language
    and leave `// TODO copy:` comment.
    - Inline label maps (`KIND_LABEL`, `DOC_LABEL`, etc.) belong in
      `lib/copy.ts`, not inline in components.
    - Determine the hardcoded-UI grep character class for the project's
      `BRIEF.md > UI Language`:
      - Latin (default): `[A-ZÁ-Úa-zá-úñ]{3,}`
      - Cyrillic: extend with `[А-Яа-я]{3,}`
      - CJK: use `[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]{2,}`
      - Inuktitut / syllabics: extend with `[᐀-ᙿ]{2,}`
      - Other: log to BLOCKER if no rule.
    - Final grep before phase DoD (Latin shown):

      ```bash
      rg "[A-ZÁ-Úa-zá-úñ]{3,}" app/ components/ --type tsx \
        | rg -v 'from "@/lib/copy"' \
        | rg '>\s*[A-ZÁ-Úa-zá-úñ]'
      ```

      Each hit either moves to copy or gets a `// TODO copy:` comment.
11. **Auth-module styling** (only if vendored): the vendored auth forms
    render with token-based inline styles. Define
    `--surface`, `--border`, `--radius` in `styles/tokens.css` even if
    the rest of the app uses Tailwind utilities.
12. Record phase end + duration into `KPIS.pass1.json >
    run.phase_durations.frontend_seconds`.

## DoD

- Every demo step has a working route.
- Every routed segment has sibling `loading.tsx` AND `error.tsx`.
- Every page shows a real empty state when the data set is empty.
- No hardcoded strings in components if UI language ≠ English (grep
  clean for the project's character class).
- No inline label maps (`*_LABEL`) outside `lib/copy.ts`.
- Every `BRIEF.md > Asset references` filename is reachable from the
  app (in `public/` or referenced from a server component).
- Self-hosted fonts have a `LICENSE.txt`.
- Auth forms render with project tokens (no broken styles) IF auth
  vendored.
- Reads use `getStore().list/read`; writes go through server actions.
  No store imports in client components.
- `pnpm build` clean.

## Commit

`phase: frontend — <one-liner>`
