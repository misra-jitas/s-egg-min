"use client";

import { useTransition } from "react";
import { setRoleAction } from "@/app/admin/users/actions";

export function RoleSelect({
  userId,
  current,
  disabled,
}: {
  userId: string;
  current: "user" | "admin";
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <form
      action={(fd) => {
        startTransition(() => {
          setRoleAction(undefined, fd);
        });
      }}
      className="inline"
    >
      <input type="hidden" name="user_id" value={userId} />
      <select
        name="role"
        defaultValue={current}
        disabled={pending || disabled}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="text-sm rounded-md border border-slate-300 px-2 py-1 disabled:opacity-50"
        aria-label="Role"
      >
        <option value="user">user</option>
        <option value="admin">admin</option>
      </select>
    </form>
  );
}
