/**
 * Demo-user seeding helper. Called from scripts/seed.ts.
 * Equivalent of auth-module's `auth_create_demo_user` SQL function:
 * idempotent, skips if email already exists.
 */

// NOTE: server-only import omitted — scripts/seed.ts loads this under tsx.
// The runtime is server-bound regardless (libsql + scrypt are Node-only).
import { hashPassword } from "./password";
import { getAuthStore } from "./store-auth";

export interface CreateDemoUserInput {
  email: string;
  password: string;
  role: "user" | "admin";
  full_name?: string;
}

export async function createDemoUser(input: CreateDemoUserInput): Promise<
  | { created: true; id: string }
  | { created: false; reason: "duplicate"; id: string }
> {
  const store = getAuthStore();
  const email = input.email.trim().toLowerCase();
  const existing = await store.list("auth_profile", { where: { email }, limit: 1 });
  if (existing.length > 0 && existing[0]) {
    return { created: false, reason: "duplicate", id: String(existing[0]["id"]) };
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const password_hash = await hashPassword(input.password);
  await store.insert(
    "auth_profile",
    {
      id,
      email,
      password_hash,
      full_name: input.full_name ?? null,
      role: input.role,
      disabled_at: null,
      created_at: now,
      updated_at: now,
    },
    { actor: "system", reason: "seed" },
  );
  return { created: true, id };
}
