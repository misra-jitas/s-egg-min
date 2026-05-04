"use server";

import { redirect } from "next/navigation";
import { signInSchema } from "@/lib/auth/schemas";
import { authConfig, safeNext } from "@/lib/auth/config";
import {
  checkRateLimit,
  getClientIp,
  isHoneypotTriggered,
  verifyTurnstile,
} from "@/lib/auth/security";
import { verifyPassword } from "@/lib/auth/password";
import { getAuthStore } from "@/lib/auth/store-auth";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { authCopy } from "@/lib/auth/copy";
import { fail, ok, type ActionResult } from "@/lib/auth/result";

export async function signInAction(
  _prev: ActionResult<undefined> | undefined,
  formData: FormData,
): Promise<ActionResult<undefined>> {
  const ip = await getClientIp();
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
    hp: formData.get("hp"),
    turnstile: formData.get("turnstile"),
    next: formData.get("next"),
  };
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    return fail(
      "invalid_input",
      authCopy.signIn.errors.invalidCredentials,
      parsed.error.flatten().fieldErrors,
    );
  }

  // Honeypot returns success-shape — never reveal that we detected the bot.
  if (isHoneypotTriggered(parsed.data.hp)) {
    return ok();
  }

  // Turnstile silent-skip if not configured.
  const turnstileOk = await verifyTurnstile(parsed.data.turnstile, ip);
  if (!turnstileOk) {
    return fail("turnstile", authCopy.signIn.errors.invalidCredentials);
  }

  const rl = await checkRateLimit("sign-in", ip);
  if (!rl.allowed) {
    return fail("rate_limited", authCopy.signIn.errors.rateLimited);
  }

  const store = getAuthStore();
  const rows = await store.list("auth_profile", {
    where: { email: parsed.data.email },
    limit: 1,
  });
  const profile = rows[0];
  // Generic error to avoid email enumeration.
  if (!profile) {
    return fail("invalid_credentials", authCopy.signIn.errors.invalidCredentials);
  }
  if (profile["disabled_at"] != null) {
    return fail("invalid_credentials", authCopy.signIn.errors.invalidCredentials);
  }
  const valid = await verifyPassword(parsed.data.password, String(profile["password_hash"]));
  if (!valid) {
    return fail("invalid_credentials", authCopy.signIn.errors.invalidCredentials);
  }

  const session = await createSession(String(profile["id"]), ip);
  await setSessionCookie(session.id, session.expiresAt);

  const next = safeNext(parsed.data.next ?? null, authConfig.defaultRedirectAfterSignIn);
  redirect(next);
}
