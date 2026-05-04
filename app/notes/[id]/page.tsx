import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { NoteForm } from "@/components/NoteForm";
import { requireUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { notesCopy } from "@/lib/auth/copy";
import type { Row } from "@/lib/store/types";

interface NoteRow extends Row {
  id: string;
  title: string;
  body: string;
  author_id: string;
}

export default async function EditNotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const note = (await getStore().read("note", id)) as NoteRow | null;
  if (!note) notFound();
  if (user.role !== "admin" && note.author_id !== user.id) {
    notFound();
  }
  return (
    <section className="min-h-screen flex flex-col">
      <Nav user={user} active="notes" />
      <main className="flex-1 max-w-2xl mx-auto w-full px-6 py-8">
        <Link href="/notes" className="text-sm text-slate-600 hover:underline">
          {notesCopy.form.backToList}
        </Link>
        <h1 className="text-2xl font-semibold mt-2 mb-6">{notesCopy.form.titleEdit}</h1>
        <NoteForm
          mode="edit"
          initial={{ id: note.id, title: note.title, body: note.body }}
        />
      </main>
    </section>
  );
}
