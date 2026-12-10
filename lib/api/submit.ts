import "server-only";

import { and, eq, isNotNull, lte, sql } from "drizzle-orm";

import {
  counterKeys,
  incrementCounters,
  playersCounterKey,
  recordDayResult,
} from "@/db/day-result";
import {
  dailySetRounds,
  dailySets,
  modelResults,
  players,
  puzzles,
  submissions,
} from "@/db/schema";
import type { Database } from "@/db/types";
import {
  apiError,
  submitRequestSchema,
  type ApiResult,
  type SubmitResponse,
} from "@/lib/contracts/api";
import { ROUNDS_PER_DAY } from "@/lib/game";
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
  /**
   * For deciding whether a finished game counts publicly (db/day-result.ts):
   * when the signed cookie was issued and the per-day IP key. Omitted in
   * tests, where every game counts.
   */
  counting?: { issuedAt: Date | null; ipKey: string | null };
};

async function playerExists(db: Database, playerId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: players.id })
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);
  return row !== undefined;
}

/** Aborts the transaction with an API error. */
class Reject extends Error {
  constructor(readonly result: ApiResult<never>) {
    super("rejected");
  }
}

/**
 * Grades one round for one player. Order: validate the body, rate-limit by
 * player and IP, check the day is today (UTC, server clock), then in one
 * transaction: create the player and take a per-player lock, insert the submission (the
 * primary key allows one per player, day and round), grade, count, record
 * the day's result after the last round (only if the par is set), and only
 * then read the answer and bot results to reveal. The par itself is never
 * returned here; the results page shows it once the day is finished.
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
  // The IP limit first, so a blocked IP writes no further rows. The per-player
  // limit only applies to a player the database already knows: a new ID has
  // nothing to protect yet, and checking it would write a row per fake ID.
  const limits: [string, number][] = [];
  if (deps.ipHash)
    limits.push([`submit:ip:${deps.ipHash}`, deps.limits.ipPerMinute]);
  limits.push([`submit:player:${playerId}`, deps.limits.playerPerMinute]);
  for (const [key, limit] of limits) {
    if (
      key.startsWith("submit:player:") &&
      !(await playerExists(deps.db, playerId))
    )
      continue;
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
          credit: puzzles.credit,
          bossModelId: dailySets.bossModelId,
          botPar: dailySets.botPar,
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
      // Serialise one player's submissions, so exactly one of them sees the
      // day complete and records the result. An advisory lock needs no
      // UPDATE privilege on players (the app role has none).
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${playerId}, 0))`,
      );
      const isCorrect = choice === target.answerKey;
      const inserted = await tx
        .insert(submissions)
        .values({
          playerId,
          puzzleDay: day,
          round,
          choice,
          isCorrect,
          // The server clock, so play time can be measured per player.
          createdAt: deps.now,
        })
        .onConflictDoNothing()
        .returning({ round: submissions.round });
      if (inserted.length === 0)
        throw new Reject(apiError(409, "already_answered"));

      const { answered, counterKeys: dayKeys } = await recordDayResult(
        tx,
        playerId,
        day,
        target.botPar,
        {
          deferCounters: true,
          counting: deps.counting && { ...deps.counting, now: deps.now },
        },
      );
      const roundsLeft = ROUNDS_PER_DAY - answered;

      const [bot] = await tx
        .select({
          runs: modelResults.runs,
          correct: modelResults.correct,
          unparseable: modelResults.unparseable,
          refused: modelResults.refused,
          modalWrongAnswer: modelResults.modalWrongAnswer,
        })
        .from(modelResults)
        .where(
          and(
            eq(modelResults.puzzleId, target.puzzleId),
            eq(modelResults.modelId, target.bossModelId),
          ),
        );

      // Global counter rows last, held only until the commit right after.
      // The player's first answer of the day (the advisory lock above makes
      // `answered` exact) counts them in "players today".
      const firstAnswer = answered === 1 ? [playersCounterKey(day)] : [];
      await incrementCounters(tx, [
        ...counterKeys(day, isCorrect),
        ...firstAnswer,
        ...dayKeys,
      ]);

      const runs = bot?.runs ?? 0;
      return {
        round,
        roundsLeft,
        correct: isCorrect,
        correctAnswer: target.answerKey,
        bot: {
          runs,
          correct: bot?.correct ?? 0,
          graded: runs - (bot?.unparseable ?? 0) - (bot?.refused ?? 0),
          modalWrongAnswer: bot?.modalWrongAnswer ?? null,
        },
        credit: target.credit,
      } satisfies SubmitResponse;
    });
    return { status: 200, body: response };
  } catch (error) {
    if (error instanceof Reject) return error.result;
    throw error;
  }
}
