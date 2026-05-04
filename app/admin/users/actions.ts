"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  addUserSchema,
  setRoleSchema,
  toggleDisableSchema,
} from "@/lib/auth/schemas";
import { adminCopy } from "@/lib/auth/copy";
import { hashPassword } from "@/lib/auth/password";
import { getAuthStore } from "@/lib/auth/store-auth";
import { getClientIp } from "@/lib/auth/security";
import { requireAdmin } from "@/lib/auth/session";
import { fail, ok, type ActionResult } from "@/lib/auth/result";

export async function addUserAction(
  _prev: ActionResult<undefined> | undefined,
  formData: FormData,
): Promise<ActionResult<undefined>> {
  const admin = await requireAdmin();
  const parsed = addUserSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
    full_name: formData.get("full_name") ?? undefined,
  });
  if (!parsed.success) {
    return fail(
      "invalid_input",
      adminCopy.users.errors.unknown,
      parsed.error.flatten().fieldErrors,
    );
  }
  const store = getAuthStore();
  const existing = await store.list("auth_profile", {
    where: { email: parsed.data.email },
    limit: 1,
  });
  if (existing.length > 0) {
    return fail("duplicate_email", adminCopy.users.errors.duplicateEmail, {
      email: [adminCopy.users.errors.duplicateEmail],
    });
  }
  const ip = await getClientIp();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const password_hash = await hashPassword(parsed.data.password);
  await store.insert(
    "auth_profile",
    {
      id,
      email: parsed.data.email,
      password_hash,
      full_name: parsed.data.full_name ?? null,
      role: parsed.data.role,
      disabled_at: null,
      created_at: now,
      updated_at: now,
    },
    { actor: admin.id, ip: ip ?? undefined, reason: "admin add user" },
  );
  revalidatePath("/admin/users");
  redirect("/admin/users");
}

export async function setRoleAction(
  _prev: ActionResult<undefined> | undefined,
  formData: FormData,
): Promise<ActionResult<undefined>> {
  const admin = await requireAdmin();
  const parsed = setRoleSchema.safeParse({
    user_id: formData.get("user_id"),
    role: formData.get("role"),
  });
  if (!parsed.success) return fail("invalid_input", adminCopy.users.errors.unknown);
  if (parsed.data.user_id === admin.id && parsed.data.role !== "admin") {
    return fail("self_demote_blocked", adminCopy.users.errors.cannotDisableSelf);
  }
  const ip = await getClientIp();
  await getAuthStore().update(
    "auth_profile",
    parsed.data.user_id,
    { role: parsed.data.role, updated_at: new Date().toISOString() },
    { actor: admin.id, ip: ip ?? undefined, reason: "admin role toggle" },
  );
  revalidatePath("/admin/users");
  return ok();
}

export async function toggleDisableAction(
  _prev: ActionResult<undefined> | undefined,
  formData: FormData,
): Promise<ActionResult<undefined>> {
  const admin = await requireAdmin();
  const parsed = toggleDisableSchema.safeParse({ user_id: formData.get("user_id") });
  if (!parsed.success) return fail("invalid_input", adminCopy.users.errors.unknown);
  if (parsed.data.user_id === admin.id) {
    return fail("self_disable_blocked", adminCopy.users.errors.cannotDisableSelf);
  }
  const store = getAuthStore();
  const target = await store.read("auth_profile", parsed.data.user_id);
  if (!target) return fail("not_found", adminCopy.users.errors.unknown);
  const ip = await getClientIp();
  const now = new Date().toISOString();
  const nextDisabledAt = target["disabled_at"] == null ? now : null;
  await store.update(
    "auth_profile",
    parsed.data.user_id,
    { disabled_at: nextDisabledAt, updated_at: now },
    { actor: admin.id, ip: ip ?? undefined, reason: "admin disable toggle" },
  );
  revalidatePath("/admin/users");
  return ok();
}
