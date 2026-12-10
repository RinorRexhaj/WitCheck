/**
 * State shared by the player forms (`/suggest`, `/feedback`) and their server
 * actions. No server code here: client components import it.
 */

/** The hidden field bots fill in; people never see it. */
export const HONEYPOT_FIELD = "website";

export type FormState<Field extends string> = {
  status: "idle" | "sent" | "error";
  message: string | null;
  fieldErrors: Partial<Record<Field, string>>;
};

export function idleState<Field extends string>(): FormState<Field> {
  return { status: "idle", message: null, fieldErrors: {} };
}

export function sentState<Field extends string>(
  message: string,
): FormState<Field> {
  return { status: "sent", message, fieldErrors: {} };
}

export function errorState<Field extends string>(
  message: string,
  fieldErrors: Partial<Record<Field, string>> = {},
): FormState<Field> {
  return { status: "error", message, fieldErrors };
}
