/**
 * Migrate both Turso databases (data + auth) per PLAN.md schema sketch.
 * Idempotent — uses `CREATE TABLE IF NOT EXISTS`.
 *
 * Usage: pnpm tsx scripts/migrate.ts
 */

import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { getStore } from "@/lib/store";
import { getAuthStore } from "@/lib/auth/store-auth";

async function main() {
  console.log("→ migrating main store (s-egg-min-data)...");
  await getStore().migrate({
    version: "001_init",
    steps: [
      {
        kind: "create_table",
        name: "note",
        columns: [
          { name: "id", type: "text", primary: true, nullable: false },
          { name: "title", type: "text", nullable: false },
          { name: "body", type: "text", nullable: false },
          { name: "author_id", type: "text", nullable: false },
          { name: "created_at", type: "timestamp", nullable: false },
          { name: "updated_at", type: "timestamp", nullable: false },
        ],
      },
    ],
  });
  console.log("✓ main store migrated.");

  console.log("→ migrating auth store (s-egg-min-auth)...");
  await getAuthStore().migrate({
    version: "001_auth_init",
    steps: [
      {
        kind: "create_table",
        name: "auth_profile",
        columns: [
          { name: "id", type: "text", primary: true, nullable: false },
          { name: "email", type: "text", nullable: false },
          { name: "password_hash", type: "text", nullable: false },
          { name: "full_name", type: "text", nullable: true },
          { name: "role", type: "text", nullable: false, default: "user" },
          { name: "disabled_at", type: "timestamp", nullable: true },
          { name: "created_at", type: "timestamp", nullable: false },
          { name: "updated_at", type: "timestamp", nullable: false },
        ],
      },
      {
        kind: "raw_sql",
        sql: "CREATE UNIQUE INDEX IF NOT EXISTS auth_profile_email_idx ON auth_profile(email)",
      },
      {
        kind: "create_table",
        name: "auth_session",
        columns: [
          { name: "id", type: "text", primary: true, nullable: false },
          { name: "user_id", type: "text", nullable: false },
          { name: "expires_at", type: "timestamp", nullable: false },
          { name: "created_at", type: "timestamp", nullable: false },
          { name: "ip", type: "text", nullable: true },
        ],
      },
      {
        kind: "raw_sql",
        sql: "CREATE INDEX IF NOT EXISTS auth_session_user_id_idx ON auth_session(user_id)",
      },
      {
        kind: "create_table",
        name: "auth_rate_limit",
        columns: [
          { name: "id", type: "text", primary: true, nullable: false },
          { name: "key", type: "text", nullable: false },
          { name: "count", type: "integer", nullable: false, default: 0 },
          { name: "window_started_at", type: "timestamp", nullable: false },
        ],
      },
      {
        kind: "raw_sql",
        sql: "CREATE INDEX IF NOT EXISTS auth_rate_limit_key_idx ON auth_rate_limit(key)",
      },
    ],
  });
  console.log("✓ auth store migrated.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
