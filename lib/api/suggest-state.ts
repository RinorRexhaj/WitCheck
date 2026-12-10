/**
 * What the suggestion form and its server action share. No server code here:
 * the form (a client component) imports it.
 */
import type { SuggestionField } from "@/lib/contracts/suggest";

import { errorState, idleState, sentState, type FormState } from "./form-state";

export { HONEYPOT_FIELD } from "./form-state";

export type SuggestState = FormState<SuggestionField>;

export const INITIAL_SUGGEST_STATE: SuggestState = idleState();

export const SUGGEST_SENT: SuggestState = sentState(
  "Thanks: we read every idea. If we use yours, it'll appear in a daily run, credited if you gave a name.",
);

export const suggestError = (
  message: string,
  fieldErrors: SuggestState["fieldErrors"] = {},
): SuggestState => errorState(message, fieldErrors);
