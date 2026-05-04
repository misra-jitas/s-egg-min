"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";

import { resetPasswordAction } from "@/app/(auth)/reset-password/actions";
import { authCopy } from "@/lib/auth/copy";
import type { ActionResult } from "@/lib/auth/result";

// Token-driven theming via `auth-module/styles/auth.css`. See `sign-in-form.tsx`
// for the integration note.

type Result = ActionResult<{ message: string }>;
const initial: Result | null = null;

export function ResetPasswordForm() {
  const router = useRouter();
  const [state, submit, pending] = useActionState(
    async (_prev: Result | null, formData: FormData) => resetPasswordAction(_prev, formData),
    initial,
  );

  useEffect(() => {
    if (state?.ok) {
      // Redirect to /sign-in after success — the action also signs the user
      // out, so this re-prompts for the new password.
      router.replace("/sign-in");
    }
  }, [state, router]);

  const fieldErr = state && !state.ok ? state.error.fields : undefined;

  return (
    <div>
      <h1 className="auth-heading">{authCopy.resetPassword.pageTitle}</h1>
      <p className="auth-sub">{authCopy.resetPassword.pageSub}</p>

      {state && !state.ok ? (
        <div role="alert" aria-live="polite" className="auth-toast auth-toast-error">
          {state.error.message}
        </div>
      ) : null}

      {state?.ok ? (
        <div role="status" aria-live="polite" className="auth-toast auth-toast-success">
          {state.data.message}
        </div>
      ) : null}

      <form action={submit} noValidate>
        <div className="auth-field">
          <label htmlFor="password" className="auth-label">
            {authCopy.resetPassword.fldPassword}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            className="auth-input"
          />
          <span className="auth-hint">{authCopy.password.requirements}</span>
          {fieldErr?.password ? <span className="auth-field-error">{fieldErr.password}</span> : null}
        </div>

        <div className="auth-field">
          <label htmlFor="confirmPassword" className="auth-label">
            {authCopy.resetPassword.fldConfirmPassword}
          </label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            className="auth-input"
          />
          {fieldErr?.confirmPassword ? (
            <span className="auth-field-error">{fieldErr.confirmPassword}</span>
          ) : null}
        </div>

        <button type="submit" className="auth-button-primary" disabled={pending}>
          {pending ? "…" : authCopy.resetPassword.submit}
        </button>
      </form>
    </div>
  );
}
