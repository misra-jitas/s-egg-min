"use client";

import { useFormStatus } from "react-dom";
import { toggleDisableAction } from "@/app/admin/users/actions";
import { adminCopy } from "@/lib/auth/copy";

function DisableButtonInner({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="text-rose-600 hover:underline text-sm disabled:opacity-50"
    >
      {pending ? "…" : disabled ? adminCopy.users.enable : adminCopy.users.disable}
    </button>
  );
}

export function DisableButton({
  userId,
  disabled,
  isSelf,
}: {
  userId: string;
  disabled: boolean;
  isSelf: boolean;
}) {
  if (isSelf) {
    return <span className="text-xs text-slate-400">(you)</span>;
  }
  return (
    <form
      action={async (fd: FormData) => {
        await toggleDisableAction(undefined, fd);
      }}
      className="inline"
    >
      <input type="hidden" name="user_id" value={userId} />
      <DisableButtonInner disabled={disabled} />
    </form>
  );
}
