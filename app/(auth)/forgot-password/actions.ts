"use server";

import { forgotPasswordSchema } from "@/lib/auth/schemas";
import {
  checkRateLimit,
  getClientIp,
  isHoneypotTriggered,
  verifyTurnstile,
} from "@/lib/auth/security";
import { authCopy } from "@/lib/auth/copy";
import { ok, type ActionResult } from "@/lib/auth/result";

/**
 * Always returns the same generic success result regardless of whether
 * the email exists. Per CLAUDE.md §9 immutable contract: never reveal
 * account existence.
 *
 * No email is wired this bake — see BRIEF.md > Stack overrides
 * (Email: NOT used). The action validates input, runs honeypot/Turnstile/
 * rate-limit checks, then returns success-shape. A future bake (Pass 2 /
 * lift to oven-1.0) wires Resend and the actual reset-token issuance.
 */
export async function forgotPasswordAction(
  _prev: ActionResult<{ message: string }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ message: string }>> {
  const ip = await getClientIp();
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
    hp: formData.get("hp"),
    turnstile: formData.get("turnstile"),
  });

  // Even on parse failure we return success-shape (email-shape leak prevention).
  if (parsed.success && isHoneypotTriggered(parsed.data.hp)) {
    return ok({ message: authCopy.forgotPassword.success });
  }
  if (parsed.success) {
    const turnstileOk = await verifyTurnstile(parsed.data.turnstile, ip);
    if (turnstileOk) {
      // We don't need to act on the rate-limit verdict — generic success
      // is returned either way. The check still records the attempt.
      await checkRateLimit("forgot-password", ip);
    }
  }
  return ok({ message: authCopy.forgotPassword.success });
}
