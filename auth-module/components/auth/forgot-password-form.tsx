"use client";

import Link from "next/link";
import { useActionState } from "react";

import { forgotPasswordAction } from "@/app/(auth)/forgot-password/actions";
import { authCopy } from "@/lib/auth/copy";
import type { ActionResult } from "@/lib/auth/result";

import { Honeypot } from "./honeypot";
import { TurnstileWidget } from "./turnstile-widget";

// Token-driven theming via `auth-module/styles/auth.css`. See `sign-in-form.tsx`
// for the integration note.

type Result = ActionResult<{ message: string }>;
const initial: Result | null = null;

export function ForgotPasswordForm() {
  const [state, submit, pending] = useActionState(
    async (_prev: Result | null, formData: FormData) => forgotPasswordAction(_prev, formData),
    initial,
  );

  // Success state: always generic. Never reveal whether the email exists.
  if (state?.ok) {
    return (
      <div>
        <h1 className="auth-heading">{authCopy.forgotPassword.pageTitle}</h1>
        <div role="status" aria-live="polite" className="auth-toast auth-toast-success">
          {state.data.message}
        </div>
        <Link href="/sign-in" className="auth-link">
          {authCopy.forgotPassword.backToSignIn}
        </Link>
      </div>
    );
  }

  const fieldErr = state && !state.ok ? state.error.fields : undefined;

  return (
    <div>
      <h1 className="auth-heading">{authCopy.forgotPassword.pageTitle}</h1>
      <p className="auth-sub">{authCopy.forgotPassword.pageSub}</p>

      {state && !state.ok ? (
        <div role="alert" aria-live="polite" className="auth-toast auth-toast-error">
          {state.error.message}
        </div>
      ) : null}

      <form action={submit} noValidate>
        <Honeypot />
        <div className="auth-field">
          <label htmlFor="email" className="auth-label">
            {authCopy.forgotPassword.fldEmail}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="auth-input"
          />
          {fieldErr?.email ? <span className="auth-field-error">{fieldErr.email}</span> : null}
        </div>
        <TurnstileWidget />
        <div className="auth-spacer-16" />
        <button type="submit" className="auth-button-primary" disabled={pending}>
          {pending ? "…" : authCopy.forgotPassword.submit}
        </button>
      </form>

      <div className="auth-meta">
        <Link href="/sign-in" className="auth-link">
          {authCopy.forgotPassword.backToSignIn}
        </Link>
      </div>
    </div>
  );
}
