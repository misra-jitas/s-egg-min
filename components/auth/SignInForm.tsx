"use client";

import { useActionState } from "react";
import { signInAction } from "@/app/(auth)/sign-in/actions";
import { authCopy } from "@/lib/auth/copy";
import { Honeypot } from "./Honeypot";
import type { ActionResult } from "@/lib/auth/result";

export function SignInForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState<
    ActionResult<undefined> | undefined,
    FormData
  >(signInAction, undefined);

  const error = state && state.ok === false ? state.error : null;

  return (
    <form action={formAction} className="space-y-3 border border-slate-200 rounded-lg p-4 max-w-sm w-full">
      <h1 className="text-2xl font-semibold mb-2">{authCopy.signIn.title}</h1>
      {error && (
        <p
          role="alert"
          className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3 py-2"
        >
          {error.message}
        </p>
      )}
      <div>
        <label className="block text-xs font-medium mb-1" htmlFor="email">
          {authCopy.signIn.fields.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1" htmlFor="password">
          {authCopy.signIn.fields.password}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <input type="hidden" name="next" value={next ?? ""} />
      <Honeypot />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-slate-900 text-white px-4 py-2 text-sm disabled:opacity-50"
      >
        {pending ? "…" : authCopy.signIn.submit}
      </button>
      <p className="text-xs text-slate-500 pt-2">
        <a href="/forgot-password" className="hover:underline">
          {authCopy.signIn.forgotLink}
        </a>
      </p>
      <p className="text-xs text-slate-500">{authCopy.signIn.signUpHint}</p>
    </form>
  );
}
