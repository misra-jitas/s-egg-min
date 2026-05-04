"use client";

import { useTransition } from "react";
import { deleteNoteAction } from "@/app/notes/actions";
import { notesCopy } from "@/lib/auth/copy";

export function DeleteNoteButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <form
      action={(fd) => {
        startTransition(() => {
          deleteNoteAction(undefined, fd);
        });
      }}
      className="inline"
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="text-rose-600 hover:underline text-sm disabled:opacity-50"
      >
        {pending ? "…" : notesCopy.list.delete}
      </button>
    </form>
  );
}
