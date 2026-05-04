"use client";

import { useFormStatus } from "react-dom";
import { setRoleAction } from "@/app/admin/users/actions";
import { roleLabels } from "@/lib/auth/copy";

function RoleSelectInner({
  userId,
  current,
  disabled,
}: {
  userId: string;
  current: "user" | "admin";
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <input type="hidden" name="user_id" value={userId} />
      <select
        name="role"
        defaultValue={current}
        disabled={pending || disabled}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="text-sm rounded-md border border-slate-300 px-2 py-1 disabled:opacity-50"
        aria-label="Role"
      >
        <option value="user">{roleLabels.user}</option>
        <option value="admin">{roleLabels.admin}</option>
      </select>
    </>
  );
}

export function RoleSelect(props: {
  userId: string;
  current: "user" | "admin";
  disabled?: boolean;
}) {
  return (
    <form
      action={async (fd: FormData) => {
        await setRoleAction(undefined, fd);
      }}
      className="inline"
    >
      <RoleSelectInner {...props} />
    </form>
  );
}
