import "server-only";

import {
  SUGGESTION_FIELDS,
  suggestionSchema,
  type SuggestionField,
} from "@/lib/contracts/suggest";
import { saveSuggestion } from "@/lib/suggestions";

import {
  fieldErrorsOf,
  honeypotFilled,
  readFields,
  withinDailyLimit,
  type FormDeps,
} from "./form-guard";
import {
  SUGGEST_SENT as SENT,
  suggestError as error,
  type SuggestState,
} from "./suggest-state";

export {
  HONEYPOT_FIELD,
  INITIAL_SUGGEST_STATE,
  type SuggestState,
} from "./suggest-state";

/** Suggestions per day, per IP bucket and per player. */
export const SUGGESTIONS_PER_DAY = 3;

export type SuggestDeps = FormDeps;

/**
 * Validates, rate-limits and stores one suggestion. Never echoes the
 * suggestion back. A filled honeypot is answered as if it were sent, and
 * dropped.
 */
export async function handleSuggestion(
  form: FormData,
  deps: SuggestDeps,
): Promise<SuggestState> {
  if (!deps.playerId)
    return error("Open any page of WitCheck first, then try again.");
  if (honeypotFilled(form)) return SENT;

  // An unticked checkbox sends nothing; the schema then explains why.
  const parsed = suggestionSchema.safeParse(
    readFields(form, SUGGESTION_FIELDS),
  );
  if (!parsed.success)
    return error(
      "Some fields need a look.",
      fieldErrorsOf<SuggestionField>(parsed.error),
    );

  if (!(await withinDailyLimit(deps, "suggest", SUGGESTIONS_PER_DAY)))
    return error(
      `That's ${SUGGESTIONS_PER_DAY} ideas today: thank you! Come back tomorrow with more.`,
    );

  await saveSuggestion(deps.db, deps.playerId, parsed.data);
  return SENT;
}
