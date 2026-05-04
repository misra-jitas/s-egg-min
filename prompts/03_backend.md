# oven-s — Phase 03 — Backend

## Inputs

- `PLAN.md > Route map, demo→deliverables` (with store calls listed)
- `lib/store/` (the agnostic adapter; do NOT import backend-specific
  code here)
- `lib/auth/*` (vendored from auth-module — only if brief earned auth;
  provides `requireUser`, `requireAdmin`, `requireStaff`)

## Outputs

- `app/<route>/actions.ts` — server actions
- `app/api/<resource>/route.ts` — route handlers (only when needed)
- `lib/validations/*.ts` — zod schemas
- `lib/lifecycle.ts` — state-machine logic, if `BRIEF.md > Unidad viva`
  is set
- `lib/result.ts` — `ok()` / `fail()` helpers (or vendored from
  auth-module if present)
- `lib/audit-ctx.ts` — small helper to build an `AuditCtx` from the
  current session

## Tasks

1. Record phase start: `date -u +%s > .oven_phase_backend_start`.
2. **Audit-ctx helper.** Create `lib/audit-ctx.ts`:

   ```ts
   import type { AuditCtx } from "@/lib/store";
   import { headers } from "next/headers";
   import { requireUser } from "@/lib/auth/session"; // omit if no auth

   export async function ctxFromRequest(reason?: string): Promise<AuditCtx> {
     const h = await headers();
     const ip =
       h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
       h.get("x-real-ip") ??
       undefined;
     // If the project has auth, get the user; else "anonymous".
     try {
       const user = await requireUser();
       return { actor: user.id, ip, reason };
     } catch {
       return { actor: "anonymous", ip, reason };
     }
   }
   ```

   Public-only s-eggs (no auth-module) drop the `requireUser` import
   entirely and always return `actor: "anonymous"` (with the IP from
   headers) — this is fine when the brief explicitly allows world-write.
3. For every demo step that mutates state, write a server action:

   ```ts
   "use server";
   import { z } from "zod";
   import { getStore } from "@/lib/store";
   import { ctxFromRequest } from "@/lib/audit-ctx";
   import { ok, fail } from "@/lib/result";

   const schema = z.object({ name: z.string().min(1) });

   export async function createLocation(input: unknown) {
     const parsed = schema.safeParse(input);
     if (!parsed.success) return fail("validation", parsed.error.message);
     const ctx = await ctxFromRequest("createLocation");
     try {
       const store = getStore();
       const row = await store.insert(
         "locations",
         { id: crypto.randomUUID(), ...parsed.data },
         ctx,
       );
       return ok(row);
     } catch (err) {
       console.error("createLocation failed", err);
       return fail("store", "could not create location");
     }
   }
   ```

   Note: the action passes `ctx` as the third argument. The honesty
   pass at polish greps for write calls without `ctx`.
4. For every demo step that reads state, prefer server-component fetch
   over route handler:

   ```ts
   const locations = await getStore().list("locations", { limit: 50 });
   ```

   Use route handlers only for: webhooks, third-party callbacks,
   multi-method endpoints, file streams.
5. **Lifecycle**: if `BRIEF.md` defines a unidad viva, encode allowed
   transitions in `lib/lifecycle.ts` as a typed map. Reject invalid
   transitions with a typed error. Note: oven-s does NOT have a
   Postgres trigger to back this up (the adapter is generic). Compensate
   by re-checking the transition inside every action that mutates
   state; document this as the known weak spot.
6. **Error contract**: every action returns
   `{ ok: true, data } | { ok: false, error: { code, message, fieldErrors? } }`.
   Never throw to the client.
7. **Auth helpers** (only if vendored): use `requireUser()`,
   `requireStaff(role)`, `requireAdmin()` from `lib/auth/session.ts`.
   Do not duplicate logic.
8. **No `any`**. Use `unknown` and narrow. Broad grep at phase end:

   ```bash
   rg "\b(?:: any\b|\bas any\b|<any>|Array<any>|: any\[\])" --type ts --type tsx
   ```

   → must return nothing.
9. **Catch hygiene**: every `try { } catch (e) {}` must log AND either
   rethrow OR return `{ ok: false, error }`. No comment-only catches:

   ```bash
   rg -U "} catch\b[^{]*\{\s*(//[^\n]*\n?\s*)*\}" --type ts --type tsx
   ```

   → must return nothing.
10. **Audit-ctx grep**. Inside `app/`, every store-write call must
    include the `ctx` argument:

    ```bash
    rg -U "store\.(insert|update|delete)\([^)]*\)" app/ \
      | rg -v "ctx[,)]"
    ```

    → must return nothing. The polish phase will count this for
    `convention_violations.unaudited_writes` and
    `convention_violations.missing_audit_ctx_in_action` (same number).
11. **Adapter leak grep**. No `app/` file may import
    `@libsql/client`, `googleapis`, `@octokit/rest`, or `pocketbase`
    directly:

    ```bash
    rg "from \"(@libsql/client|googleapis|@octokit/rest|pocketbase)\"" app/
    ```

    → must return nothing.
12. Record phase end + duration into `KPIS.pass1.json >
    run.phase_durations.backend_seconds`.

## DoD

- Every server action has a zod input schema.
- Every store-write call site passes `ctx` (audit grep clean).
- Every action returns the typed result contract.
- Every auth-required action calls `requireUser()` /
  `requireStaff()` / `requireAdmin()` (only applies if auth vendored).
- Every lifecycle transition is gated by `lib/lifecycle.ts` (and
  re-checked inside the action that mutates state, since oven-s has no
  DB trigger).
- No comment-only / empty catches (multiline grep clean).
- No `any` (broad grep clean).
- No backend-specific imports outside `lib/store/` (adapter-leak grep
  clean).
- `pnpm typecheck && pnpm build && pnpm lint` clean.

## Commit

`phase: backend — <one-liner>`
