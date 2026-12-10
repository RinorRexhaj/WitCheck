/**
 * What the feedback form and its server action share. No server code here:
 * the form (a client component) imports it.
 */
import type { FeedbackField } from "@/lib/contracts/feedback";

import { errorState, idleState, sentState, type FormState } from "./form-state";

export { HONEYPOT_FIELD } from "./form-state";

export type FeedbackState = FormState<FeedbackField>;

export const INITIAL_FEEDBACK_STATE: FeedbackState = idleState();

export const FEEDBACK_SENT: FeedbackState = sentState(
  "Thanks: we read everything. We can't reply, since we don't ask for an email.",
);

export const feedbackError = (
  message: string,
  fieldErrors: FeedbackState["fieldErrors"] = {},
): FeedbackState => errorState(message, fieldErrors);
