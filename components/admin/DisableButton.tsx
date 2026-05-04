"use client";

import { useTransition } from "react";
import { toggleDisableAction } from "@/app/admin/users/actions";
import { adminCopy } from "@/lib/auth/copy";

export function DisableButton({
  userId,
  disabled,
  isSelf,
}: {
  userId: string;
  disabled: boolean;
  isSelf: boolean;
}) {
  const [pending, startTransition] = useTransition();
  if (isSelf) {
    return <span className="text-xs text-slate-400">(you)</span>;
  }
  return (
    <form
      action={(fd) => {
        startTransition(() => {
          toggleDisableAction(undefined, fd);
        });
      }}
      className="inline"
    >
      <input type="hidden" name="user_id" value={userId} />
      <button
        type="submit"
        disabled={pending}
        className="text-rose-600 hover:underline text-sm disabled:opacity-50"
      >
        {pending ? "…" : disabled ? adminCopy.users.enable : adminCopy.users.disable}
      </button>
    </form>
  );
}
