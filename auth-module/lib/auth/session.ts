import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "staff" | "member";
  isDisabled: boolean;
};

// Returns the signed-in user + profile row, or null. Never throws.
// Single source of truth for "who's signed in" in server components / actions.
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) {
    console.warn("getSessionUser: auth.getUser failed", userErr.message);
    return null;
  }
  if (!user) return null;

  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_disabled")
    .eq("id", user.id)
    .maybeSingle<{
      id: string;
      email: string | null;
      full_name: string;
      role: "admin" | "staff" | "member";
      is_disabled: boolean;
    }>();

  if (profileErr) {
    console.warn("getSessionUser: profile lookup failed", profileErr.message);
    return null;
  }
  if (!profile) {
    // Trigger should have created this. If we got here the trigger silently
    // failed — the user can still sign out, but we treat them as anonymous.
    console.warn("getSessionUser: no profile row for user", user.id);
    return null;
  }

  return {
    id: profile.id,
    email: profile.email ?? user.email ?? "",
    fullName: profile.full_name,
    role: profile.role,
    isDisabled: profile.is_disabled,
  };
}

export async function requireUser(opts?: { next?: string }): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.isDisabled) {
    const next = opts?.next ?? "/";
    redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  }
  return user;
}

export async function requireStaffOrAdmin(opts?: { next?: string }): Promise<SessionUser> {
  const user = await requireUser(opts);
  if (user.role !== "admin" && user.role !== "staff") {
    redirect("/");
  }
  return user;
}

export async function requireAdmin(opts?: { next?: string }): Promise<SessionUser> {
  const user = await requireUser(opts);
  if (user.role !== "admin") {
    redirect("/");
  }
  return user;
}

// Convenience: typed Database access for callers that want to reach into other
// tables after establishing identity.
export type { Database };
