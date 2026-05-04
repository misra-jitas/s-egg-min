/**
 * Seed both Turso databases per demo-data.json + BRIEF.md > Demo data scope.
 * Idempotent: if a row with the same id (or email) exists, skips it.
 *
 * Usage: pnpm tsx scripts/seed.ts
 */

import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getStore } from "@/lib/store";
import { createDemoUser } from "@/lib/auth/seed";
import { getAuthStore } from "@/lib/auth/store-auth";

interface DemoData {
  entities: { note: Array<Record<string, unknown>> };
  auth_seed: Array<{ email: string; password: string; role: "user" | "admin"; full_name?: string }>;
}

async function main() {
  const raw = readFileSync(join(process.cwd(), "demo-data.json"), "utf8");
  const parsed = JSON.parse(raw) as DemoData;

  console.log("→ seeding auth_profile (1 admin per BRIEF.md > Demo data scope)...");
  let adminId: string | null = null;
  for (const u of parsed.auth_seed) {
    const result = await createDemoUser({
      email: u.email,
      password: u.password,
      role: u.role,
      full_name: u.full_name,
    });
    if (result.created) {
      console.log(`  + created ${u.email} (${u.role}, id=${result.id})`);
    } else {
      console.log(`  - skipped ${u.email} — already exists (id=${result.id})`);
    }
    if (u.role === "admin" && adminId == null) adminId = result.id;
  }
  if (!adminId) {
    // Fallback: look up admin by email if seeding skipped.
    const rows = await getAuthStore().list("auth_profile", { where: { email: "admin@demo.example" }, limit: 1 });
    if (rows[0]) adminId = String(rows[0]["id"]);
  }
  if (!adminId) {
    throw new Error("seed: could not resolve admin id — auth seeding failed");
  }

  console.log("→ seeding note (1 row per demo-data.json)...");
  const store = getStore();
  for (const n of parsed.entities.note) {
    const id = String(n["id"]);
    const existing = await store.read("note", id);
    if (existing) {
      console.log(`  - skipped note/${id} — already exists`);
      continue;
    }
    const authorMarker = String(n["author_id"]);
    const author_id =
      authorMarker.startsWith("_resolve_at_seed_") ? adminId : authorMarker;
    await store.insert(
      "note",
      {
        id,
        title: String(n["title"]),
        body: String(n["body"]),
        author_id,
        created_at: String(n["created_at"]),
        updated_at: String(n["updated_at"]),
      },
      { actor: "system", reason: "seed" },
    );
    console.log(`  + inserted note/${id}`);
  }

  console.log("✓ seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
