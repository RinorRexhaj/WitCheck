import "server-only";

import {
  FEEDBACK_FIELDS,
  feedbackSchema,
  type FeedbackField,
} from "@/lib/contracts/feedback";
import { saveFeedback } from "@/lib/feedback";

import {
  FEEDBACK_SENT as SENT,
  feedbackError as error,
  type FeedbackState,
} from "./feedback-state";
import {
  fieldErrorsOf,
  honeypotFilled,
  readFields,
  withinDailyLimit,
  type FormDeps,
} from "./form-guard";

/** Feedback per day, per IP bucket and per player. */
export const FEEDBACK_PER_DAY = 5;

export type FeedbackDeps = FormDeps & {
  /** The request's User-Agent; stored only if the player ticks the box. */
  userAgent: string | null;
};

/**
 * Validates, rate-limits and stores one piece of feedback. Never echoes it
 * back. A filled honeypot is answered as if it were sent, and dropped.
 */
export async function handleFeedback(
  form: FormData,
  deps: FeedbackDeps,
): Promise<FeedbackState> {
  if (!deps.playerId)
    return error("Open any page of WitCheck first, then try again.");
  if (honeypotFilled(form)) return SENT;

  const parsed = feedbackSchema.safeParse(readFields(form, FEEDBACK_FIELDS));
  if (!parsed.success)
    return error(
      "Some fields need a look.",
      fieldErrorsOf<FeedbackField>(parsed.error),
    );

  if (!(await withinDailyLimit(deps, "feedback", FEEDBACK_PER_DAY)))
    return error(
      `That's ${FEEDBACK_PER_DAY} messages today: thank you! Come back tomorrow if there's more.`,
    );

  await saveFeedback(deps.db, deps.playerId, parsed.data, deps.userAgent);
  return SENT;
}
