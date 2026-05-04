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
import { magicLinkSchema, signInSchema } from "@/lib/auth/schemas";
import { formDataToObject, zodToActionError } from "@/lib/auth/zod-helpers";
import { createClient } from "@/lib/supabase/server";

export async function signInAction(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult<{ next: string }>> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const raw = formDataToObject(formData);
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    // Validation errors are visible — they're about the user's own input, not
    // about whether the email exists.
    return fail(zodToActionError(parsed.error));
  }

  const { email, password, next, hp } = parsed.data;

  // Honeypot. Pretend success without doing anything. We log the event but
  // never expose to the bot whether it succeeded.
  if (isHoneypotTriggered(hp)) {
    await writeAudit({
      event: "honeypot_triggered",
      email,
      ip,
      userAgent,
      meta: { surface: "sign-in" },
    });
    return ok({ next: next || authConfig.defaultRedirectAfterSignIn });
  }

  // Rate limit BEFORE touching Supabase Auth so we don't burn its quota.
  const rl = await checkRateLimit("sign_in", authConfig.rateLimit.signIn, { ip, email });
  if (!rl.allowed) {
    await writeAudit({
      event: "rate_limited",
      email,
      ip,
      userAgent,
      meta: { surface: "sign-in", reason: rl.reason },
    });
    return fail({ code: "rate_limited", message: authCopy.generic.rateLimited });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    // Server-side: log specific error for debugging.
    console.warn("signInAction: failed", { email, message: error?.message });
    await writeAudit({
      event: "sign_in_failed",
      email,
      ip,
      userAgent,
      meta: { reason: error?.message ?? "unknown" },
    });
    // Client-side: generic message — never reveal whether the email exists.
    return fail({ code: "invalid_credentials", message: authCopy.generic.invalidCredentials });
  }

  await writeAudit({
    event: "sign_in_success",
    userId: data.user.id,
    email,
    ip,
    userAgent,
  });

  return ok({ next: next && next.startsWith("/") ? next : authConfig.defaultRedirectAfterSignIn });
}

// Magic-link request. Signed in via the email flow → user lands on
// /auth/callback with a code. shouldCreateUser=false prevents enumeration via
// magic-link account creation.
export async function magicLinkAction(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult<{ message: string }>> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const raw = formDataToObject(formData);
  const parsed = magicLinkSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(zodToActionError(parsed.error));
  }

  const { email, next, hp, turnstile } = parsed.data;

  if (isHoneypotTriggered(hp)) {
    await writeAudit({
      event: "honeypot_triggered",
      email,
      ip,
      userAgent,
      meta: { surface: "magic-link" },
    });
    return ok({ message: authCopy.generic.magicLinkSent });
  }

  const rl = await checkRateLimit("magic_link", authConfig.rateLimit.magicLink, { ip, email });
  if (!rl.allowed) {
    await writeAudit({
      event: "rate_limited",
      email,
      ip,
      userAgent,
      meta: { surface: "magic-link", reason: rl.reason },
    });
    return ok({ message: authCopy.generic.magicLinkSent });
  }

  const turnstileResult = await verifyTurnstile(turnstile, ip);
  if (!turnstileResult.ok) {
    await writeAudit({
      event: "turnstile_failed",
      email,
      ip,
      userAgent,
      meta: { surface: "magic-link", reason: turnstileResult.reason },
    });
    return fail({ code: "turnstile_failed", message: authCopy.generic.securityCheckFailed });
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: siteUrl
        ? `${siteUrl}/auth/callback?next=${encodeURIComponent(safeNext)}`
        : undefined,
    },
  });

  if (error) {
    console.warn("magicLinkAction: supabase error", { email, message: error.message });
  }

  await writeAudit({
    event: "magic_link_requested",
    email,
    ip,
    userAgent,
    meta: { ok: !error },
  });

  return ok({ message: authCopy.generic.magicLinkSent });
}
