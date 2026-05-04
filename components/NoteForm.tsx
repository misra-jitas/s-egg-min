"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  createNoteAction,
  updateNoteAction,
} from "@/app/notes/actions";
import { notesCopy } from "@/lib/auth/copy";
import type { ActionResult } from "@/lib/auth/result";

export interface NoteFormProps {
  mode: "create" | "edit";
  initial?: { id: string; title: string; body: string };
}

export function NoteForm({ mode, initial }: NoteFormProps) {
  const action = mode === "create" ? createNoteAction : updateNoteAction;
  const [state, formAction, pending] = useActionState<
    ActionResult<undefined> | undefined,
    FormData
  >(action, undefined);
  const error = state && state.ok === false ? state.error : null;
  const fieldErrors = error?.fieldErrors ?? {};

  return (
    <form action={formAction} data-test-id="note-form" className="space-y-4">
      {mode === "edit" && initial && <input type="hidden" name="id" value={initial.id} />}
      {error && (
        <p
          role="alert"
          className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-md px-3 py-2"
        >
          {error.message}
        </p>
      )}
      <div>
        <label className="block text-sm font-medium mb-1" htmlFor="title">
          {notesCopy.form.fields.title}
        </label>
        <input
          id="title"
          name="title"
          required
          defaultValue={initial?.title ?? ""}
          className="w-full rounded-md border border-slate-300 px-3 py-2"
          aria-invalid={fieldErrors.title ? true : undefined}
        />
        {fieldErrors.title?.[0] && (
          <p className="text-xs text-rose-600 mt-1">{fieldErrors.title[0]}</p>
        )}
      </div>
      <div>
        <label className="block text-sm font-medium mb-1" htmlFor="body">
          {notesCopy.form.fields.body}
        </label>
        <textarea
          id="body"
          name="body"
          rows={6}
          defaultValue={initial?.body ?? ""}
          className="w-full rounded-md border border-slate-300 px-3 py-2"
        />
      </div>
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-slate-900 text-white px-4 py-2 text-sm disabled:opacity-50"
        >
          {pending ? "…" : notesCopy.form.submit}
        </button>
        <Link href="/notes" className="text-sm text-slate-600 hover:underline">
          {notesCopy.form.cancel}
        </Link>
      </div>
    </form>
  );
}
