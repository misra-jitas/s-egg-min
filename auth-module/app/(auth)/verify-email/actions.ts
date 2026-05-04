"use server";

import { authConfig } from "@/lib/auth/config";
import { authCopy } from "@/lib/auth/copy";
import { fail, ok, type ActionResult } from "@/lib/auth/result";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  isHoneypotTriggered,
  writeAudit,
} from "@/lib/auth/security";
import { resendVerificationSchema } from "@/lib/auth/schemas";
import { formDataToObject, zodToActionError } from "@/lib/auth/zod-helpers";
import { createClient } from "@/lib/supabase/server";

export async function resendVerificationAction(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult<{ message: string }>> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const raw = formDataToObject(formData);
  const parsed = resendVerificationSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(zodToActionError(parsed.error));
  }

  const { email, hp } = parsed.data;

  if (isHoneypotTriggered(hp)) {
    await writeAudit({
      event: "honeypot_triggered",
      email,
      ip,
      userAgent,
      meta: { surface: "verify-email-resend" },
    });
    return ok({ message: authCopy.generic.verificationResent });
  }

  const rl = await checkRateLimit("verify_resend", authConfig.rateLimit.verifyResend, {
    ip,
    email,
  });
  if (!rl.allowed) {
    await writeAudit({
      event: "rate_limited",
      email,
      ip,
      userAgent,
      meta: { surface: "verify-email-resend", reason: rl.reason },
    });
    return ok({ message: authCopy.generic.verificationResent });
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: siteUrl ? `${siteUrl}/auth/callback?next=${encodeURIComponent("/")}` : undefined,
    },
  });

  if (error) {
    console.warn("resendVerificationAction: supabase error", { email, message: error.message });
  }

  await writeAudit({
    event: "email_verified",
    email,
    ip,
    userAgent,
    meta: { stage: "resend_requested", ok: !error },
  });

  return ok({ message: authCopy.generic.verificationResent });
}
