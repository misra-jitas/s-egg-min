"use server";

import { authCopy } from "@/lib/auth/copy";
import { fail, ok, type ActionResult } from "@/lib/auth/result";
import { getClientIp, getUserAgent, writeAudit } from "@/lib/auth/security";
import { resetPasswordSchema } from "@/lib/auth/schemas";
import { formDataToObject, zodToActionError } from "@/lib/auth/zod-helpers";
import { createClient } from "@/lib/supabase/server";

// The password-recovery flow lands the user on /reset-password with a session
// already established via the email link. This server action only completes
// the password update — it relies on the client having an authenticated
// session via getUser().
export async function resetPasswordAction(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult<{ message: string }>> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const raw = formDataToObject(formData);
  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(zodToActionError(parsed.error));
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();

  if (userErr || !user) {
    await writeAudit({
      event: "password_reset_completed",
      ip,
      userAgent,
      meta: { ok: false, reason: "no_session" },
    });
    return fail({
      code: "session_missing",
      message: authCopy.resetPassword.expired,
    });
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    console.warn("resetPasswordAction: updateUser failed", error.message);
    await writeAudit({
      event: "password_reset_completed",
      userId: user.id,
      email: user.email ?? null,
      ip,
      userAgent,
      meta: { ok: false, reason: error.message },
    });
    return fail({ code: "update_failed", message: authCopy.generic.unexpectedError });
  }

  await writeAudit({
    event: "password_reset_completed",
    userId: user.id,
    email: user.email ?? null,
    ip,
    userAgent,
    meta: { ok: true },
  });

  // Force fresh sign-in: invalidate the recovery session so the user re-auths
  // with the new password.
  await supabase.auth.signOut();

  return ok({ message: authCopy.generic.passwordReset });
}
