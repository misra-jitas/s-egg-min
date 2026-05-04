"use client";

import Link from "next/link";
import { useActionState } from "react";

import { signUpAction } from "@/app/(auth)/sign-up/actions";
import { authCopy } from "@/lib/auth/copy";
import type { ActionResult } from "@/lib/auth/result";

import { Honeypot } from "./honeypot";
import { TurnstileWidget } from "./turnstile-widget";

// Token-driven theming via `auth-module/styles/auth.css`. See `sign-in-form.tsx`
// for the integration note.

type Result = ActionResult<{ message: string }>;
const initial: Result | null = null;

export function SignUpForm() {
  const [state, submit, pending] = useActionState(
    async (_prev: Result | null, formData: FormData) => signUpAction(_prev, formData),
    initial,
  );

  // Success state: don't redirect — user must click the verification link.
  if (state?.ok) {
    return (
      <div>
        <h1 className="auth-heading">{authCopy.signUp.pageTitle}</h1>
        <div role="status" aria-live="polite" className="auth-toast auth-toast-success">
          {state.data.message}
        </div>
        <Link href="/sign-in" className="auth-link">
          {authCopy.signIn.pageTitle}
        </Link>
      </div>
    );
  }

  const fieldErr = state && !state.ok ? state.error.fields : undefined;

  return (
    <div>
      <h1 className="auth-heading">{authCopy.signUp.pageTitle}</h1>
      <p className="auth-sub">{authCopy.signUp.pageSub}</p>

      {state && !state.ok ? (
        <div role="alert" aria-live="polite" className="auth-toast auth-toast-error">
          {state.error.message}
        </div>
      ) : null}

      <form action={submit} noValidate>
        <Honeypot />

        <div className="auth-field">
          <label htmlFor="fullName" className="auth-label">
            {authCopy.signUp.fldFullName}
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            className="auth-input"
          />
          {fieldErr?.fullName ? <span className="auth-field-error">{fieldErr.fullName}</span> : null}
        </div>

        <div className="auth-field">
          <label htmlFor="email" className="auth-label">
            {authCopy.signUp.fldEmail}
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

        <div className="auth-field">
          <label htmlFor="password" className="auth-label">
            {authCopy.signUp.fldPassword}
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
            {authCopy.signUp.fldConfirmPassword}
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

        <TurnstileWidget />
        <div className="auth-spacer-16" />

        <button type="submit" className="auth-button-primary" disabled={pending}>
          {pending ? "…" : authCopy.signUp.submit}
        </button>
      </form>

      <div className="auth-meta">
        {authCopy.signUp.haveAccount}{" "}
        <Link href="/sign-in" className="auth-link">
          {authCopy.signUp.signIn}
        </Link>
      </div>
    </div>
  );
}
