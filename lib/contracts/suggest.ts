import { z } from "zod";

import { SUGGESTION_KINDS } from "@/lib/game";

/** Field limits, shared by the form, this schema and the database checks. */
export const SUGGEST_LIMITS = {
  prompt: 600,
  option: 120,
  explanation: 400,
  source: 300,
  credit: 30,
} as const;

const text = (max: number, empty: string) =>
  z.string().trim().min(1, empty).max(max, `Keep it under ${max} characters.`);

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters.`)
    .transform((value) => value || null);

/**
 * A player's puzzle idea from `/suggest`. Messages are shown next to the
 * field, so they are written for players.
 */
export const suggestionSchema = z
  .strictObject({
    kind: z.enum(SUGGESTION_KINDS, {
      error: "Pick what kind of puzzle it is.",
    }),
    prompt: text(SUGGEST_LIMITS.prompt, "Write the puzzle."),
    optionA: text(SUGGEST_LIMITS.option, "Write option A."),
    optionB: text(SUGGEST_LIMITS.option, "Write option B."),
    optionC: text(SUGGEST_LIMITS.option, "Write option C."),
    answer: z.enum(["A", "B", "C"], { error: "Pick the right option." }),
    explanation: text(
      SUGGEST_LIMITS.explanation,
      "Say in a line why it's right.",
    ),
    source: optional(SUGGEST_LIMITS.source),
    credit: optional(SUGGEST_LIMITS.credit).refine(
      (value) => value === null || /^[\p{L}\p{N} .'_-]+$/u.test(value),
      "Use letters, numbers, spaces and . ' _ - only.",
    ),
    rights: z.literal("yes", {
      error:
        "Please confirm the idea is yours or that you've said where it's from.",
    }),
  })
  .superRefine((value, ctx) => {
    const labels = [value.optionA, value.optionB, value.optionC].map((o) =>
      o.toLowerCase(),
    );
    if (new Set(labels).size !== 3)
      ctx.addIssue({
        code: "custom",
        path: ["optionC"],
        message: "The three options need to be different.",
      });
  });

export type Suggestion = z.output<typeof suggestionSchema>;
export type SuggestionField = keyof z.input<typeof suggestionSchema>;

/** The form fields read from a submission, as plain strings. */
export const SUGGESTION_FIELDS: SuggestionField[] = [
  "kind",
  "prompt",
  "optionA",
  "optionB",
  "optionC",
  "answer",
  "explanation",
  "source",
  "credit",
  "rights",
];
