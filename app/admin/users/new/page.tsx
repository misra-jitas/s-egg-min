import Link from "next/link";
import { Nav } from "@/components/Nav";
import { AddUserForm } from "@/components/admin/AddUserForm";
import { requireAdmin } from "@/lib/auth/session";
import { adminCopy } from "@/lib/auth/copy";

export default async function NewUserPage() {
  const admin = await requireAdmin();
  return (
    <section className="min-h-screen flex flex-col">
      <Nav user={admin} active="admin" />
      <main className="flex-1 max-w-2xl mx-auto w-full px-6 py-8">
        <Link href="/admin/users" className="text-sm text-slate-600 hover:underline">
          ← Back to users
        </Link>
        <h1 className="text-2xl font-semibold mt-2 mb-6">{adminCopy.users.addNew.title}</h1>
        <AddUserForm />
      </main>
    </section>
  );
}
