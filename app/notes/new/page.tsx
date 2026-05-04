import Link from "next/link";
import { Nav } from "@/components/Nav";
import { NoteForm } from "@/components/NoteForm";
import { requireUser } from "@/lib/auth/session";
import { notesCopy } from "@/lib/auth/copy";

export default async function NewNotePage() {
  const user = await requireUser();
  return (
    <section id="notes-new" className="min-h-screen flex flex-col">
      <Nav user={user} active="notes" />
      <main className="flex-1 max-w-2xl mx-auto w-full px-6 py-8">
        <Link href="/notes" className="text-sm text-slate-600 hover:underline">
          {notesCopy.form.backToList}
        </Link>
        <h1 className="text-2xl font-semibold mt-2 mb-6">{notesCopy.form.titleNew}</h1>
        <NoteForm mode="create" />
      </main>
    </section>
  );
}
