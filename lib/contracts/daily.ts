import { z } from "zod";

import { MODEL_TIERS, ROUND_TYPES, ROUNDS_PER_DAY } from "@/lib/game";
import {
  gridAssetSchema,
  imageAssetSchema,
  noAssetSchema,
  shellAssetSchema,
  svgAssetSchema,
} from "@/lib/puzzles/assets";

/**
 * The daily puzzle payload sent to the browser before any submission.
 * Prompts, options and assets only: no answer keys, grades, pass rates,
 * par or raw model responses (CLAUDE.md rule 1). Every object is strict, so
 * an extra field fails validation instead of leaking.
 */
export const publicOptionSchema = z.strictObject({
  key: z.string(),
  label: z.string(),
});

export const publicRoundSchema = z.strictObject({
  round: z.number().int().min(1).max(ROUNDS_PER_DAY),
  roundType: z.enum(ROUND_TYPES),
  prompt: z.string(),
  options: z.array(publicOptionSchema).min(2),
  // Strict per-type asset shapes (lib/puzzles/assets.ts); the mapper also
  // checks the shape matches the round type.
  assets: z.union([
    svgAssetSchema,
    imageAssetSchema,
    shellAssetSchema,
    gridAssetSchema,
    noAssetSchema,
  ]),
});

export const publicDailySetSchema = z.strictObject({
  day: z.string(),
  gameNumber: z.number().int(),
  boss: z.strictObject({
    modelId: z.string(),
    displayName: z.string(),
    provider: z.string(),
    tier: z.enum(MODEL_TIERS),
  }),
  rounds: z.array(publicRoundSchema).length(ROUNDS_PER_DAY),
});

export type PublicOption = z.infer<typeof publicOptionSchema>;
export type PublicRound = z.infer<typeof publicRoundSchema>;
export type PublicDailySet = z.infer<typeof publicDailySetSchema>;

/** Field names that must never appear in the public payload, at any depth. */
export const FORBIDDEN_PUBLIC_KEYS = [
  "answer",
  "answerKey",
  "answer_key",
  "correct",
  "isCorrect",
  "is_correct",
  "runs",
  "unparseable",
  "passRate",
  "rawResponse",
  "raw_response",
  "parsedAnswer",
  "parsed_answer",
  "modalWrongAnswer",
  "modal_wrong_answer",
  "botPar",
  "bot_par",
  // A suggested puzzle's credit is shown after the round is answered; its
  // author and suggestion are never shown at all.
  "credit",
  "submissionId",
  "submission_id",
  "submitterPlayerId",
  "submitter_player_id",
] as const;

export type ForbiddenPublicKey = (typeof FORBIDDEN_PUBLIC_KEYS)[number];
