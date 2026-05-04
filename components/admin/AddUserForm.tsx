"use client";

import { useActionState } from "react";
import Link from "next/link";
import { addUserAction } from "@/app/admin/users/actions";
import { adminCopy, roleLabels } from "@/lib/auth/copy";
import type { ActionResult } from "@/lib/auth/result";

export function AddUserForm() {
  const [state, formAction, pending] = useActionState<
    ActionResult<undefined> | undefined,
    FormData
  >(addUserAction, undefined);
  const error = state && state.ok === false ? state.error : null;
  const fieldErrors = error?.fieldErrors ?? {};

  return (
    <form
      action={formAction}
      data-test-id="add-user-form"
      className="space-y-3 max-w-md border border-slate-200 rounded-lg p-4"
    >
      {error && (
        <p
          role="alert"
          className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3 py-2"
        >
          {error.message}
        </p>
      )}
      <div>
        <label className="block text-xs font-medium mb-1" htmlFor="new-email">
          {adminCopy.users.addNew.fields.email}
        </label>
        <input
          id="new-email"
          name="email"
          type="email"
          required
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        {fieldErrors.email?.[0] && (
          <p className="text-xs text-rose-600 mt-1">{fieldErrors.email[0]}</p>
        )}
      </div>
      <div>
        <label className="block text-xs font-medium mb-1" htmlFor="new-password">
          {adminCopy.users.addNew.fields.password}
        </label>
        <input
          id="new-password"
          name="password"
          type="password"
          required
          minLength={8}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        {fieldErrors.password?.[0] && (
          <p className="text-xs text-rose-600 mt-1">{fieldErrors.password[0]}</p>
        )}
      </div>
      <div>
        <label className="block text-xs font-medium mb-1" htmlFor="new-role">
          {adminCopy.users.addNew.fields.role}
        </label>
        <select
          id="new-role"
          name="role"
          defaultValue="user"
          className="rounded-md border border-slate-300 px-2 py-1 text-sm"
        >
          <option value="user">{roleLabels.user}</option>
          <option value="admin">{roleLabels.admin}</option>
        </select>
      </div>
      <div className="flex items-center gap-2 pt-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-slate-900 text-white px-4 py-2 text-sm disabled:opacity-50"
        >
          {pending ? "…" : adminCopy.users.addNew.submit}
        </button>
        <Link href="/admin/users" className="text-sm text-slate-600 hover:underline">
          {adminCopy.users.addNew.cancel}
        </Link>
      </div>
    </form>
  );
}
