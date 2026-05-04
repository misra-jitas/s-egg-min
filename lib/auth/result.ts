/**
 * Typed action result. Server actions return this shape so forms render
 * predictable error/success states. CLAUDE.md §6.1: every action validates
 * input with zod and returns this contract.
 */

export type FieldErrors = Record<string, string[]>;

export interface ActionError {
  code: string;
  message: string;
  fieldErrors?: FieldErrors;
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

export function ok<T>(data: T): ActionResult<T>;
export function ok(): ActionResult<undefined>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data: data as T };
}

export function fail(
  code: string,
  message: string,
  fieldErrors?: FieldErrors,
): ActionResult<never> {
  return { ok: false, error: { code, message, fieldErrors } };
}
