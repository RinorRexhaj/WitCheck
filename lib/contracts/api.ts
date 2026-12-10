/**
 * Typed request and response contracts for the route handlers in app/api.
 * Requests are validated with these schemas; responses are typed by them.
 */
import { z } from "zod";

import { ROUNDS_PER_DAY } from "@/lib/game";
import { isPuzzleDay } from "@/lib/time";

const puzzleDaySchema = z
  .string()
  .refine(isPuzzleDay, "must be a YYYY-MM-DD day");

export const API_ERROR_CODES = [
  "invalid_request",
  "invalid_choice",
  "missing_player",
  "day_closed",
  "no_daily_set",
  "already_answered",
  "rate_limited",
  "forbidden",
  "not_found",
  "unsupported_media_type",
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];
export type ApiError = { error: ApiErrorCode };

/** POST /api/submit */
export const submitRequestSchema = z.strictObject({
  day: puzzleDaySchema,
  round: z.number().int().min(1).max(ROUNDS_PER_DAY),
  choice: z.string().regex(/^[A-Z0-9_]{1,16}$/),
});
export type SubmitRequest = z.infer<typeof submitRequestSchema>;

/** Revealed only after the player has submitted this round. */
export type SubmitResponse = {
  round: number;
  /** Rounds this player still has to answer today. */
  roundsLeft: number;
  correct: boolean;
  correctAnswer: string;
  bot: {
    runs: number;
    correct: number;
    /** Runs that gave an answer (unparseable replies and refusals excluded). */
    graded: number;
    modalWrongAnswer: string | null;
  };
  /** "Puzzle idea by …" for a player's suggestion; null otherwise. */
  credit: string | null;
};

/** Finished games won (beat) and lost against the boss. */
export type GameTally = { beat: number; lost: number };

/**
 * GET /api/stats: raw answer tallies and finished games, all-time and today.
 * Polled by the live tug-of-war.
 */
export type StatsResponse = {
  allTime: { correct: number; wrong: number };
  today: { day: string; correct: number; wrong: number };
  games: { allTime: GameTally; today: GameTally };
};

/** GET /api/runs?puzzle=<uuid> */
export const runsQuerySchema = z.strictObject({ puzzle: z.uuid() });
export type RunsQuery = z.infer<typeof runsQuerySchema>;

export type RunsResponse = {
  puzzleId: string;
  model: { modelId: string; provider: string; displayName: string };
  runs: {
    runIndex: number;
    rawResponse: string;
    parsedAnswer: string | null;
    parseStatus: "parsed" | "unparseable" | "refused";
    /** How the run was obtained: API batch, or manual testing in a chat app. */
    source: "api_batch" | "manual_chat" | "fake";
    modelIdVerified: boolean;
    isCorrect: boolean | null;
    settings: Record<string, unknown>;
    runAt: string;
  }[];
};

/**
 * GET /api/og?share=<share id>. The old `?day=` card is gone: nothing linked
 * to it, and it rendered a fresh image for any date (security review L4).
 */
export const ogQuerySchema = z.strictObject({
  share: z.string().regex(/^[0-9A-Za-z]{10}$/),
});
export type OgQuery = z.infer<typeof ogQuerySchema>;

/** A handler result, turned into a Response by the route file. */
export type ApiResult<T> = {
  status: number;
  body: T | ApiError;
  headers?: Record<string, string>;
};

export function apiError(
  status: number,
  error: ApiErrorCode,
  headers?: Record<string, string>,
): ApiResult<never> {
  return { status, body: { error }, headers };
}
