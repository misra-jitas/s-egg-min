"use client";

import Link from "next/link";
import { useActionState } from "react";

import { resendVerificationAction } from "@/app/(auth)/verify-email/actions";
import { authCopy } from "@/lib/auth/copy";
import type { ActionResult } from "@/lib/auth/result";

import { Honeypot } from "./honeypot";

// Token-driven theming via `auth-module/styles/auth.css`. See `sign-in-form.tsx`
// for the integration note.

type Result = ActionResult<{ message: string }>;
const initial: Result | null = null;

export function VerifyEmailPanel({ email }: { email: string }) {
  const [state, submit, pending] = useActionState(
    async (_prev: Result | null, formData: FormData) => resendVerificationAction(_prev, formData),
    initial,
  );

  const fieldErr = state && !state.ok ? state.error.fields : undefined;

  return (
    <div>
      <h1 className="auth-heading">{authCopy.verifyEmail.pageTitle}</h1>
      <p className="auth-sub">{authCopy.verifyEmail.pageSub}</p>

      {email ? <div className="auth-email-display">{email}</div> : null}

      {state ? (
        <div
          role={state.ok ? "status" : "alert"}
          aria-live="polite"
          className={`auth-toast ${state.ok ? "auth-toast-success" : "auth-toast-error"}`}
        >
          {state.ok ? state.data.message : state.error.message}
        </div>
      ) : null}

      <form action={submit} noValidate>
        <Honeypot />
        {email ? (
          <input type="hidden" name="email" value={email} />
        ) : (
          <div className="auth-field">
            <label htmlFor="email" className="auth-label">
              Email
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
        )}
        <button type="submit" className="auth-button-primary" disabled={pending}>
          {pending ? "…" : authCopy.verifyEmail.resendCta}
        </button>
      </form>

      <div className="auth-meta">
        <Link href="/sign-in" className="auth-link">
          {authCopy.verifyEmail.backToSignIn}
        </Link>
      </div>
    </div>
  );
}
