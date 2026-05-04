import Link from "next/link";
import { Nav } from "@/components/Nav";
import { RoleSelect } from "@/components/admin/RoleSelect";
import { DisableButton } from "@/components/admin/DisableButton";
import { requireAdmin } from "@/lib/auth/session";
import { getAuthStore } from "@/lib/auth/store-auth";
import { adminCopy } from "@/lib/auth/copy";
import type { Row } from "@/lib/store/types";

interface UserRow extends Row {
  id: string;
  email: string;
  role: "user" | "admin";
  disabled_at: string | null;
  created_at: string;
}

export default async function AdminUsersPage() {
  const admin = await requireAdmin();
  const rows = (await getAuthStore().list("auth_profile", {
    order: [{ field: "created_at", dir: "asc" }],
  })) as UserRow[];

  return (
    <section id="admin-users" className="min-h-screen flex flex-col">
      <Nav user={admin} active="admin" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold">{adminCopy.users.title}</h1>
          <Link
            href="/admin/users/new"
            className="rounded-md bg-slate-900 text-white px-4 py-2 text-sm"
          >
            + {adminCopy.users.addCta}
          </Link>
        </div>
        <div className="overflow-hidden border border-slate-200 rounded-lg">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left">
              <tr>
                <th className="px-4 py-2 font-medium">{adminCopy.users.columns.email}</th>
                <th className="px-4 py-2 font-medium">{adminCopy.users.columns.role}</th>
                <th className="px-4 py-2 font-medium">{adminCopy.users.columns.status}</th>
                <th className="px-4 py-2 font-medium text-right">
                  {adminCopy.users.columns.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200" data-test-id="users-list">
              {rows.map((u) => {
                const isSelf = u.id === admin.id;
                const isDisabled = u.disabled_at != null;
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium">{u.email}</td>
                    <td className="px-4 py-3">
                      <RoleSelect
                        userId={u.id}
                        current={u.role}
                        disabled={isSelf}
                      />
                    </td>
                    <td className="px-4 py-3">
                      {isDisabled ? (
                        <span className="inline-flex items-center rounded-full bg-slate-200 text-slate-700 px-2 py-0.5 text-xs">
                          {adminCopy.users.statusDisabled}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-900 px-2 py-0.5 text-xs">
                          {adminCopy.users.statusActive}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DisableButton
                        userId={u.id}
                        disabled={isDisabled}
                        isSelf={isSelf}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </section>
  );
}
