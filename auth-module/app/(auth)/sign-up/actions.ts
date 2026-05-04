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
import { signUpSchema } from "@/lib/auth/schemas";
import { formDataToObject, zodToActionError } from "@/lib/auth/zod-helpers";
import { createClient } from "@/lib/supabase/server";

export async function signUpAction(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult<{ message: string }>> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const raw = formDataToObject(formData);
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(zodToActionError(parsed.error));
  }

  const { email, password, fullName, hp, turnstile } = parsed.data;

  if (isHoneypotTriggered(hp)) {
    await writeAudit({
      event: "honeypot_triggered",
      email,
      ip,
      userAgent,
      meta: { surface: "sign-up" },
    });
    // Pretend success.
    return ok({ message: authCopy.generic.signUpInitiated });
  }

  const rl = await checkRateLimit("sign_up", authConfig.rateLimit.signUp, { ip, email });
  if (!rl.allowed) {
    await writeAudit({
      event: "rate_limited",
      email,
      ip,
      userAgent,
      meta: { surface: "sign-up", reason: rl.reason },
    });
    return fail({ code: "rate_limited", message: authCopy.generic.rateLimited });
  }

  const turnstileResult = await verifyTurnstile(turnstile, ip);
  if (!turnstileResult.ok) {
    await writeAudit({
      event: "turnstile_failed",
      email,
      ip,
      userAgent,
      meta: { surface: "sign-up", reason: turnstileResult.reason },
    });
    return fail({ code: "turnstile_failed", message: authCopy.generic.securityCheckFailed });
  }

  const supabase = await createClient();

  // Always return the same message regardless of whether the email is already
  // registered — that's how we avoid account enumeration. Supabase signUp
  // also handles this on its side: an existing email with confirmed status
  // returns a generic-looking response.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: siteUrl ? `${siteUrl}/auth/callback?next=${encodeURIComponent("/")}` : undefined,
    },
  });

  if (error) {
    console.warn("signUpAction: supabase error", { email, message: error.message });
    await writeAudit({
      event: "sign_up_initiated",
      email,
      ip,
      userAgent,
      meta: { ok: false, reason: error.message },
    });
    // Still return a generic success-like message.
    return ok({ message: authCopy.generic.signUpInitiated });
  }

  await writeAudit({
    event: "sign_up_initiated",
    userId: data.user?.id ?? null,
    email,
    ip,
    userAgent,
    meta: { ok: true, requiresVerification: authConfig.emailVerification.required },
  });

  return ok({ message: authCopy.generic.signUpInitiated });
}
