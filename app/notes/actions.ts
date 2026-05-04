"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getStore } from "@/lib/store";
import { requireUser } from "@/lib/auth/session";
import { getClientIp } from "@/lib/auth/security";
import { noteCreateSchema, noteUpdateSchema, noteDeleteSchema } from "@/lib/auth/schemas";
import { notesCopy } from "@/lib/auth/copy";
import { fail, ok, type ActionResult } from "@/lib/auth/result";
import type { Row } from "@/lib/store/types";

export interface NoteFormState {
  message?: string;
  fieldErrors?: Record<string, string[]>;
}

export async function createNoteAction(
  _prev: ActionResult<undefined> | undefined,
  formData: FormData,
): Promise<ActionResult<undefined>> {
  const user = await requireUser();
  const parsed = noteCreateSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) {
    return fail(
      "invalid_input",
      notesCopy.form.errors.titleRequired,
      parsed.error.flatten().fieldErrors,
    );
  }
  const ip = await getClientIp();
  const store = getStore();
  const id = `note_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await store.insert(
    "note",
    {
      id,
      title: parsed.data.title,
      body: parsed.data.body,
      author_id: user.id,
      created_at: now,
      updated_at: now,
    },
    { actor: user.id, ip: ip ?? undefined, reason: "user create note" },
  );
  revalidatePath("/notes");
  redirect("/notes");
}

export async function updateNoteAction(
  _prev: ActionResult<undefined> | undefined,
  formData: FormData,
): Promise<ActionResult<undefined>> {
  const user = await requireUser();
  const parsed = noteUpdateSchema.safeParse({
    id: formData.get("id"),
    title: formData.get("title"),
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) {
    return fail(
      "invalid_input",
      notesCopy.form.errors.titleRequired,
      parsed.error.flatten().fieldErrors,
    );
  }
  const store = getStore();
  const existing = (await store.read("note", parsed.data.id)) as Row | null;
  if (!existing) return fail("not_found", notesCopy.form.errors.notFound);
  if (user.role !== "admin" && existing["author_id"] !== user.id) {
    return fail("forbidden", notesCopy.form.errors.forbidden);
  }
  const ip = await getClientIp();
  await store.update(
    "note",
    parsed.data.id,
    {
      title: parsed.data.title,
      body: parsed.data.body,
      updated_at: new Date().toISOString(),
    },
    { actor: user.id, ip: ip ?? undefined, reason: "user edit note" },
  );
  revalidatePath("/notes");
  revalidatePath(`/notes/${parsed.data.id}`);
  redirect("/notes");
}

export async function deleteNoteAction(
  _prev: ActionResult<undefined> | undefined,
  formData: FormData,
): Promise<ActionResult<undefined>> {
  const user = await requireUser();
  const parsed = noteDeleteSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return fail("invalid_input", notesCopy.form.errors.unknown);
  const store = getStore();
  const existing = (await store.read("note", parsed.data.id)) as Row | null;
  if (!existing) return ok();
  if (user.role !== "admin" && existing["author_id"] !== user.id) {
    return fail("forbidden", notesCopy.form.errors.forbidden);
  }
  const ip = await getClientIp();
  await store.delete("note", parsed.data.id, {
    actor: user.id,
    ip: ip ?? undefined,
    reason: "user delete note",
  });
  revalidatePath("/notes");
  redirect("/notes");
}
