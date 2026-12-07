import "server-only";

import { and, eq, isNotNull, lte, sql } from "drizzle-orm";

import {
  counters,
  dailySetRounds,
  dailySets,
  modelResults,
  puzzles,
  submissions,
} from "@/db/schema";
import type { Database, Transaction } from "@/db/types";
import {
  apiError,
  submitRequestSchema,
  type ApiResult,
  type SubmitResponse,
} from "@/lib/contracts/api";
import { ensurePlayer } from "@/lib/players";
import { retryAfterSeconds, type RateLimiter } from "@/lib/rate-limit";
import { puzzleDay } from "@/lib/time";

const WINDOW_MS = 60_000;

export type SubmitDeps = {
  db: Database;
  now: Date;
  playerId: string | null;
  /** Hashed client IP, or null when no trusted proxy provides one. */
  ipHash: string | null;
  limiter: RateLimiter;
  limits: { playerPerMinute: number; ipPerMinute: number };
};

/** Aborts the transaction with an API error. */
class Reject extends Error {
  constructor(readonly result: ApiResult<never>) {
    super("rejected");
  }
}

/** Raw tallies; how they map onto "Humans vs AI" waits for the scoring rule. */
export function counterKeys(day: string, correct: boolean): string[] {
  const outcome = correct ? "correct" : "wrong";
  return [`answers:${outcome}`, `day:${day}:${outcome}`];
}

async function incrementCounters(
  tx: Transaction,
  keys: string[],
): Promise<void> {
  await tx
    .insert(counters)
    .values(keys.map((key) => ({ key, value: 1 })))
    .onConflictDoUpdate({
      target: counters.key,
      set: { value: sql`${counters.value} + 1` },
    });
}

/**
 * Grades one round for one player. Order: validate the body, rate-limit by
 * player and IP, check the day is today (UTC, server clock), then in one
 * transaction: create the player, insert the submission (the primary key
 * allows one per player, day and round), grade, count, and only then read
 * the answer and bot results to reveal.
 */
export async function handleSubmit(
  body: unknown,
  deps: SubmitDeps,
): Promise<ApiResult<SubmitResponse>> {
  const parsed = submitRequestSchema.safeParse(body);
  if (!parsed.success) return apiError(400, "invalid_request");
  const { day, round, choice } = parsed.data;

  const { playerId } = deps;
  if (!playerId) return apiError(400, "missing_player");

  const nowMs = deps.now.getTime();
  const limits: [string, number][] = [
    [`submit:player:${playerId}`, deps.limits.playerPerMinute],
  ];
  if (deps.ipHash)
    limits.push([`submit:ip:${deps.ipHash}`, deps.limits.ipPerMinute]);
  for (const [key, limit] of limits) {
    const result = await deps.limiter.consume(key, limit, WINDOW_MS, nowMs);
    if (!result.allowed) {
      return apiError(429, "rate_limited", {
        "Retry-After": String(retryAfterSeconds(result.resetAt, nowMs)),
      });
    }
  }

  if (day !== puzzleDay(deps.now)) return apiError(409, "day_closed");

  try {
    const response = await deps.db.transaction(async (tx) => {
      const [target] = await tx
        .select({
          puzzleId: puzzles.id,
          answerKey: puzzles.answerKey,
          options: puzzles.options,
          bossModelId: dailySets.bossModelId,
        })
        .from(dailySetRounds)
        .innerJoin(dailySets, eq(dailySets.puzzleDay, dailySetRounds.puzzleDay))
        .innerJoin(puzzles, eq(puzzles.id, dailySetRounds.puzzleId))
        .where(
          and(
            eq(dailySetRounds.puzzleDay, day),
            eq(dailySetRounds.round, round),
            isNotNull(dailySets.publishedAt),
            lte(dailySets.publishedAt, deps.now),
          ),
        );
      if (!target) throw new Reject(apiError(404, "no_daily_set"));
      if (!target.options.some((option) => option.key === choice)) {
        throw new Reject(apiError(400, "invalid_choice"));
      }

      await ensurePlayer(tx, playerId);
      const isCorrect = choice === target.answerKey;
      const inserted = await tx
        .insert(submissions)
        .values({ playerId, puzzleDay: day, round, choice, isCorrect })
        .onConflictDoNothing()
        .returning({ round: submissions.round });
      if (inserted.length === 0)
        throw new Reject(apiError(409, "already_answered"));

      await incrementCounters(tx, counterKeys(day, isCorrect));

      const [bot] = await tx
        .select({
          runs: modelResults.runs,
          correct: modelResults.correct,
          modalWrongAnswer: modelResults.modalWrongAnswer,
        })
        .from(modelResults)
        .where(
          and(
            eq(modelResults.puzzleId, target.puzzleId),
            eq(modelResults.modelId, target.bossModelId),
          ),
        );

      return {
        round,
        correct: isCorrect,
        correctAnswer: target.answerKey,
        bot: {
          runs: bot?.runs ?? 0,
          correct: bot?.correct ?? 0,
          modalWrongAnswer: bot?.modalWrongAnswer ?? null,
        },
      } satisfies SubmitResponse;
    });
    return { status: 200, body: response };
  } catch (error) {
    if (error instanceof Reject) return error.result;
    throw error;
  }
}
