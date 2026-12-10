import "server-only";

import type { Database } from "@/db/types";
import {
  SUGGESTION_FIELDS,
  suggestionSchema,
  type SuggestionField,
} from "@/lib/contracts/suggest";
import type { RateLimiter } from "@/lib/rate-limit";
import { saveSuggestion } from "@/lib/suggestions";

import {
  HONEYPOT_FIELD,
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
const DAY_MS = 24 * 60 * 60 * 1000;

export type SuggestDeps = {
  db: Database;
  playerId: string | null;
  /** Hashed IP bucket, or null without a trusted proxy. */
  ipHash: string | null;
  limiter: RateLimiter;
  now: number;
};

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
  if (String(form.get(HONEYPOT_FIELD) ?? "")) return SENT;

  const raw = Object.fromEntries(
    SUGGESTION_FIELDS.map((field) => [field, String(form.get(field) ?? "")]),
  );
  // An unticked checkbox sends nothing; the schema then explains why.
  const parsed = suggestionSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: SuggestState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as SuggestionField;
      fieldErrors[field] ??= issue.message;
    }
    return error("Some fields need a look.", fieldErrors);
  }

  // The IP first, so a blocked IP writes no further limiter rows.
  const keys = [
    deps.ipHash && `suggest:ip:${deps.ipHash}`,
    `suggest:player:${deps.playerId}`,
  ].filter((key): key is string => Boolean(key));
  for (const key of keys) {
    const limit = await deps.limiter.consume(
      key,
      SUGGESTIONS_PER_DAY,
      DAY_MS,
      deps.now,
    );
    if (!limit.allowed)
      return error(
        `That's ${SUGGESTIONS_PER_DAY} ideas today: thank you! Come back tomorrow with more.`,
      );
  }

  await saveSuggestion(deps.db, deps.playerId, parsed.data);
  return SENT;
}
