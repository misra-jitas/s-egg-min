"use server";

import { authConfig } from "@/lib/auth/config";
import { authCopy } from "@/lib/auth/copy";
import { fail, ok, type ActionResult } from "@/lib/auth/result";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  isHoneypotTriggered,
  verifyTurnstile,
  writeAudit,
} from "@/lib/auth/security";
import { forgotPasswordSchema } from "@/lib/auth/schemas";
import { formDataToObject, zodToActionError } from "@/lib/auth/zod-helpers";
import { createClient } from "@/lib/supabase/server";

export async function forgotPasswordAction(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult<{ message: string }>> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const raw = formDataToObject(formData);
  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(zodToActionError(parsed.error));
  }

  const { email, hp, turnstile } = parsed.data;

  // Honeypot → pretend success.
  if (isHoneypotTriggered(hp)) {
    await writeAudit({
      event: "honeypot_triggered",
      email,
      ip,
      userAgent,
      meta: { surface: "forgot-password" },
    });
    return ok({ message: authCopy.generic.forgotPasswordSent });
  }

  const rl = await checkRateLimit("forgot_password", authConfig.rateLimit.forgotPassword, {
    ip,
    email,
  });
  if (!rl.allowed) {
    await writeAudit({
      event: "rate_limited",
      email,
      ip,
      userAgent,
      meta: { surface: "forgot-password", reason: rl.reason },
    });
    // Still return generic success — even rate-limit responses must not leak.
    return ok({ message: authCopy.generic.forgotPasswordSent });
  }

  const turnstileResult = await verifyTurnstile(turnstile, ip);
  if (!turnstileResult.ok) {
    await writeAudit({
      event: "turnstile_failed",
      email,
      ip,
      userAgent,
      meta: { surface: "forgot-password", reason: turnstileResult.reason },
    });
    return fail({ code: "turnstile_failed", message: authCopy.generic.securityCheckFailed });
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: siteUrl ? `${siteUrl}/reset-password` : undefined,
  });

  if (error) {
    // Log but return generic success.
    console.warn("forgotPasswordAction: supabase error", { email, message: error.message });
  }

  await writeAudit({
    event: "password_reset_requested",
    email,
    ip,
    userAgent,
    meta: { ok: !error },
  });

  return ok({ message: authCopy.generic.forgotPasswordSent });
}
