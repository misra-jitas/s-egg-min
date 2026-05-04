import type { ZodError } from "zod";

import type { ActionError } from "./result";

// Turn a Zod issue list into a single ActionError with a per-field map.
// Caller is free to ignore the per-field map and just show the message.
export function zodToActionError(err: ZodError): ActionError {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_form";
    if (!fields[key]) fields[key] = issue.message;
  }
  const first = err.issues[0]?.message ?? "Invalid input.";
  return { code: "validation", message: first, fields };
}

// Cheap FormData → object converter for server actions. Server actions
// receive FormData; zod wants a plain object.
export function formDataToObject(fd: FormData): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [key, value] of fd.entries()) {
    if (typeof value === "string") obj[key] = value;
  }
  return obj;
}
