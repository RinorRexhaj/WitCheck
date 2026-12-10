import { z } from "zod";

import { FEEDBACK_KINDS, ROUNDS_PER_DAY } from "@/lib/game";
import { isPuzzleDay } from "@/lib/time";

/** Field limits, shared by the form, this schema and the database checks. */
export const FEEDBACK_LIMITS = {
  message: 2_000,
  page: 200,
  userAgent: 300,
} as const;

/** Optional context: blank or malformed values are dropped, never errors. */
const page = z
  .string()
  .transform((value) =>
    /^\/[\w\-/.?=&%]*$/.test(value) && value.length <= FEEDBACK_LIMITS.page
      ? value
      : null,
  );
const day = z
  .string()
  .transform((value) => (isPuzzleDay(value) ? value : null));
const round = z.string().transform((value) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= ROUNDS_PER_DAY ? n : null;
});

/** One piece of player feedback from `/feedback`. */
export const feedbackSchema = z.strictObject({
  kind: z.enum(FEEDBACK_KINDS, { error: "Pick what it's about." }),
  message: z
    .string()
    .trim()
    .min(1, "Tell us what happened or what you think.")
    .max(
      FEEDBACK_LIMITS.message,
      `Keep it under ${FEEDBACK_LIMITS.message.toLocaleString("en-US")} characters.`,
    ),
  page,
  day,
  round,
  device: z.string().transform((value) => value === "yes"),
});

export type Feedback = z.output<typeof feedbackSchema>;
export type FeedbackField = keyof z.input<typeof feedbackSchema>;

export const FEEDBACK_FIELDS: FeedbackField[] = [
  "kind",
  "message",
  "page",
  "day",
  "round",
  "device",
];
