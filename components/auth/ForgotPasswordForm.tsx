"use client";

import { useActionState } from "react";
import { forgotPasswordAction } from "@/app/(auth)/forgot-password/actions";
import { authCopy } from "@/lib/auth/copy";
import { Honeypot } from "./Honeypot";
import type { ActionResult } from "@/lib/auth/result";

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState<
    ActionResult<{ message: string }> | undefined,
    FormData
  >(forgotPasswordAction, undefined);

  if (state?.ok) {
    return (
      <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-4 text-sm max-w-sm w-full">
        {state.data.message}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-3 border border-slate-200 rounded-lg p-4 max-w-sm w-full">
      <h1 className="text-2xl font-semibold mb-1">{authCopy.forgotPassword.title}</h1>
      <p className="text-sm text-slate-600 mb-2">{authCopy.forgotPassword.body}</p>
      <div>
        <label className="block text-xs font-medium mb-1" htmlFor="email">
          {authCopy.forgotPassword.fields.email}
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
      <Honeypot />
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-slate-900 text-white px-4 py-2 text-sm disabled:opacity-50"
      >
        {pending ? "…" : authCopy.forgotPassword.submit}
      </button>
    </form>
  );
}
