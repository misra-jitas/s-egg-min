import Link from "next/link";
import { Nav } from "@/components/Nav";
import { DeleteNoteButton } from "@/components/DeleteNoteButton";
import { requireUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { getAuthStore } from "@/lib/auth/store-auth";
import { notesCopy } from "@/lib/auth/copy";
import type { Row } from "@/lib/store/types";

interface NoteRow extends Row {
  id: string;
  title: string;
  body: string;
  author_id: string;
  created_at: string;
  updated_at: string;
}

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const store = getStore();
  const notes = (await store.list("note", {
    order: [{ field: "created_at", dir: "desc" }],
  })) as NoteRow[];

  // Resolve author emails (one tiny query per unique author).
  const authorIds = Array.from(new Set(notes.map((n) => n.author_id)));
  const authStore = getAuthStore();
  const authorEmailById = new Map<string, string>();
  for (const id of authorIds) {
    const rows = await authStore.list("auth_profile", { where: { id }, limit: 1 });
    const row = rows[0];
    if (row) authorEmailById.set(id, String(row["email"] ?? ""));
  }

  return (
    <section id="notes" className="min-h-screen flex flex-col">
      <Nav user={user} active="notes" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8">
        {sp.denied && (
          <p
            role="alert"
            className="mb-4 text-sm rounded-md bg-amber-50 border border-amber-200 px-3 py-2"
          >
            You do not have permission to access that page.
          </p>
        )}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold">{notesCopy.list.title}</h1>
          <Link
            href="/notes/new"
            className="rounded-md bg-slate-900 text-white px-4 py-2 text-sm"
          >
            {notesCopy.list.newCta}
          </Link>
        </div>
        {notes.length === 0 ? (
          <p className="text-sm text-slate-500" data-test-id="notes-empty">
            {notesCopy.list.empty}
          </p>
        ) : (
          <div className="overflow-hidden border border-slate-200 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">{notesCopy.list.columns.title}</th>
                  <th className="px-4 py-2 font-medium">{notesCopy.list.columns.author}</th>
                  <th className="px-4 py-2 font-medium">{notesCopy.list.columns.created}</th>
                  <th className="px-4 py-2 font-medium text-right">
                    {notesCopy.list.columns.actions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200" data-test-id="notes-list">
                {notes.map((n) => {
                  const canEdit = user.role === "admin" || n.author_id === user.id;
                  return (
                    <tr key={n.id}>
                      <td className="px-4 py-3 font-medium">{n.title}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {authorEmailById.get(n.author_id) ?? "(unknown)"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {n.created_at.slice(0, 16).replace("T", " ")}
                      </td>
                      <td className="px-4 py-3 text-right space-x-3">
                        {canEdit && (
                          <Link
                            href={`/notes/${n.id}`}
                            className="text-slate-700 hover:underline text-sm"
                          >
                            {notesCopy.list.edit}
                          </Link>
                        )}
                        {canEdit && <DeleteNoteButton id={n.id} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </section>
  );
}
