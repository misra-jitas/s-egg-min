"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";

import { signInAction, magicLinkAction } from "@/app/(auth)/sign-in/actions";
import { authCopy } from "@/lib/auth/copy";
import type { ActionResult } from "@/lib/auth/result";

import { Honeypot } from "./honeypot";
import { TurnstileWidget } from "./turnstile-widget";

// Token-driven theming lives in `auth-module/styles/auth.css` — the host
// project imports it once at the root layout. Class names use the `auth-`
// prefix to avoid collisions with the host project's own styles. Override
// look-and-feel via the host's `styles/tokens.css` (the CSS custom properties
// `--surface`, `--border`, `--radius`, etc. all have safe fallbacks).

type SignInResult = ActionResult<{ next: string }>;
type MagicResult = ActionResult<{ message: string }>;

const initialSignIn: SignInResult | null = null;
const initialMagic: MagicResult | null = null;

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "magic">("password");

  const [pwState, pwSubmit, pwPending] = useActionState(
    async (_prev: SignInResult | null, formData: FormData) => signInAction(_prev, formData),
    initialSignIn,
  );

  const [magicState, magicSubmit, magicPending] = useActionState(
    async (_prev: MagicResult | null, formData: FormData) => magicLinkAction(_prev, formData),
    initialMagic,
  );

  useEffect(() => {
    if (pwState?.ok) {
      router.replace(pwState.data.next);
    }
  }, [pwState, router]);

  const pwFieldErr = pwState && !pwState.ok ? pwState.error.fields : undefined;
  const magicFieldErr = magicState && !magicState.ok ? magicState.error.fields : undefined;

  return (
    <div>
      <h1 className="auth-heading">{authCopy.signIn.pageTitle}</h1>
      <p className="auth-sub">{authCopy.signIn.pageSub}</p>

      {pwState && !pwState.ok ? (
        <div role="alert" aria-live="polite" className="auth-toast auth-toast-error">
          {pwState.error.message}
        </div>
      ) : null}

      {magicState ? (
        <div
          role="status"
          aria-live="polite"
          className={`auth-toast ${magicState.ok ? "auth-toast-success" : "auth-toast-error"}`}
        >
          {magicState.ok ? magicState.data.message : magicState.error.message}
        </div>
      ) : null}

      {mode === "password" ? (
        <form action={pwSubmit} noValidate>
          <Honeypot />
          <input type="hidden" name="next" value={next} />
          <div className="auth-field">
            <label htmlFor="email" className="auth-label">
              {authCopy.signIn.fldEmail}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder={authCopy.signIn.fldEmailPlaceholder}
              className="auth-input"
            />
            {pwFieldErr?.email ? <span className="auth-field-error">{pwFieldErr.email}</span> : null}
          </div>
          <div className="auth-field">
            <label htmlFor="password" className="auth-label">
              {authCopy.signIn.fldPassword}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder={authCopy.signIn.fldPasswordPlaceholder}
              className="auth-input"
            />
            {pwFieldErr?.password ? (
              <span className="auth-field-error">{pwFieldErr.password}</span>
            ) : null}
          </div>
          <div className="auth-row">
            <Link href="/forgot-password" className="auth-link">
              {authCopy.signIn.forgot}
            </Link>
          </div>
          <button type="submit" className="auth-button-primary" disabled={pwPending}>
            {pwPending ? "…" : authCopy.signIn.submit}
          </button>
          <div className="auth-button-secondary-row">
            <button
              type="button"
              className="auth-button-secondary"
              onClick={() => setMode("magic")}
              disabled={pwPending}
            >
              {authCopy.signIn.magicLink}
            </button>
          </div>
        </form>
      ) : (
        <form action={magicSubmit} noValidate>
          <Honeypot />
          <input type="hidden" name="next" value={next} />
          <div className="auth-field">
            <label htmlFor="magic-email" className="auth-label">
              {authCopy.signIn.fldEmail}
            </label>
            <input
              id="magic-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder={authCopy.signIn.fldEmailPlaceholder}
              className="auth-input"
            />
            {magicFieldErr?.email ? (
              <span className="auth-field-error">{magicFieldErr.email}</span>
            ) : null}
          </div>
          <TurnstileWidget />
          <div className="auth-spacer-16" />
          <button type="submit" className="auth-button-primary" disabled={magicPending}>
            {magicPending ? "…" : authCopy.signIn.magicLink}
          </button>
          <div className="auth-button-secondary-row">
            <button
              type="button"
              className="auth-button-secondary"
              onClick={() => setMode("password")}
              disabled={magicPending}
            >
              {authCopy.signIn.submit}
            </button>
          </div>
        </form>
      )}

      <div className="auth-meta">
        {authCopy.signIn.noAccount}{" "}
        <Link href="/sign-up" className="auth-link">
          {authCopy.signIn.signUp}
        </Link>
      </div>
    </div>
  );
}
