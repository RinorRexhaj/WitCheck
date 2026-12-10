/**
 * What the suggestion form and its server action share. No server code here:
 * the form (a client component) imports it.
 */
import type { SuggestionField } from "@/lib/contracts/suggest";

/** The hidden field bots fill in; people never see it. */
export const HONEYPOT_FIELD = "website";

export type SuggestState = {
  status: "idle" | "sent" | "error";
  message: string | null;
  fieldErrors: Partial<Record<SuggestionField, string>>;
};

export const INITIAL_SUGGEST_STATE: SuggestState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

export const SUGGEST_SENT: SuggestState = {
  status: "sent",
  message:
    "Thanks: we read every idea. If we use yours, it'll appear in a daily run, credited if you gave a name.",
  fieldErrors: {},
};

export const suggestError = (
  message: string,
  fieldErrors: SuggestState["fieldErrors"] = {},
): SuggestState => ({ status: "error", message, fieldErrors });
