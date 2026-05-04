import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });

import { getAuthStore } from "@/lib/auth/store-auth";
import { verifyPassword } from "@/lib/auth/password";

async function main() {
  const rows = await getAuthStore().list("auth_profile", {
    where: { email: "admin@demo.example" },
    limit: 1,
  });
  const r = rows[0];
  if (!r) throw new Error("no row");
  console.log("found:", r["email"], "role=", r["role"], "hash type=", typeof r["password_hash"]);
  const hash = String(r["password_hash"]);
  console.log("hash head:", hash.slice(0, 50));
  const ok = await verifyPassword("demo1234", hash);
  console.log("verify result:", ok);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
