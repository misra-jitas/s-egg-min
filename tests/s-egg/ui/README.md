# ui/ — s-egg-min (minimum hatchable test)

> Single static `index.html` mock with all 4 logical screens stacked
> as `<section>` blocks. Vanilla HTML + Tailwind CDN (just for the
> mock — phase 04 swaps to compiled Tailwind in the Next.js port).
> No JS framework. No data flow.
>
> Phase 04 splits this into 4 routes per the table below.

## Layout

```
ui/
  README.md         ← this file
  index.html        ← all 4 mock screens
  tokens/           ← (empty — defaults are fine for a test egg)
```

## Screen index → route map

| Screen `<section id="...">` | Route (`app/...`) | Audience | Notes |
|---|---|---|---|
| `home` | `/` | anon | Landing hero + sign-in CTA. |
| `notes` | `/notes` | user/admin | Table: title, author email, created_at, edit/delete. CTA "New note". |
| `notes-new` | `/notes/new` | user/admin | Form: title (required) + body (textarea). Submit → redirect to `/notes`. |
| `admin-users` | `/admin/users` | admin | Table: email, role select, disabled toggle, "Add user" CTA. |

Auth routes (`/sign-in`, etc.) are NOT in this mock — vendored from
`auth-module/` at phase 02. Phase 04 styles them with the same
tokens (system stack + neutral colors).

## Porting rules

This is vanilla HTML, NOT a Claude Design React-bundle.

- **Preserve `id` attrs** (`<section id="home">` → `<Home/>` emits
  `<section id="home">`). Polish honesty grep depends on these.
- **Preserve `data-*` attrs** (`data-test-id`, `data-section`).
- **Tailwind classes**: the mock uses Tailwind via CDN; phase 04
  ports the same class names with `tailwind.config.ts` already in
  place. No tokens to extract — defaults are good.
- **No JS to translate**. Behaviors are server actions:
  - `<form action={createNote}>` for `/notes/new`
  - `<form action={addUser}>` for `/admin/users/new`
  - Per-row buttons in `/admin/users` are `<form action={toggleDisable}>` etc.
- **Empty / loading / error states**: phase 04 ships `loading.tsx`
  + `error.tsx` siblings for each route. Skeleton loading (no
  full-page spinner).

## What phase 04 must NOT do

- Don't invent extra routes. The brief lists exactly 13 (8
  vendored auth + 5 project). No more.
- Don't add a rich-text editor. Notes are plain text.
- Don't add pagination. Single page, all rows.
- Don't add multi-language. English only.

## Conflict resolution

If the brief and this mock disagree on copy, **brief wins**. Logged
to `PLAN.md > Conflicts`.

## Why so terse

This is a regression-test fixture. The minimum viable mock is the
right call — it isolates pipeline bugs from "you wrote a confusing
mock" bugs. If a real client egg fails, we can grow this fixture.
