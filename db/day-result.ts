/**
 * Counters and the day's result for one player, shared by the submit route
 * (after the last round) and `pnpm daily:set-par` (backfill). No
 * `server-only` import, so CLI scripts can use it too.
 */
import { and, eq, sql } from "drizzle-orm";

import { ROUNDS_PER_DAY } from "@/lib/game";
import { beatBoss, playerScore } from "@/lib/scoring";

import { counters, dailyPlayerResults, submissions } from "./schema";
import type { DatabaseOrTransaction } from "./types";

/** Raw answer tallies, all-time and per UTC day. */
export function counterKeys(day: string, correct: boolean): string[] {
  const outcome = correct ? "correct" : "wrong";
  return [`answers:${outcome}`, `day:${day}:${outcome}`];
}

/** Finished days won or lost against the boss, all-time and per UTC day. */
export function dayCounterKeys(day: string, beat: boolean): string[] {
  const outcome = beat ? "beat" : "lost";
  return [`days:${outcome}`, `day:${day}:days:${outcome}`];
}

export async function incrementCounters(
  db: DatabaseOrTransaction,
  keys: string[],
): Promise<void> {
  await db
    .insert(counters)
    .values(keys.map((key) => ({ key, value: 1 })))
    .onConflictDoUpdate({
      target: counters.key,
      set: { value: sql`${counters.value} + 1` },
    });
}

/**
 * Records the player's result for the day once all rounds are answered and
 * the par is set. Idempotent: an existing result is left alone, and the day
 * counters move only when a result is newly recorded. Call inside the
 * transaction that holds the player's lock.
 */
export async function recordDayResult(
  db: DatabaseOrTransaction,
  playerId: string,
  day: string,
  par: number | null,
): Promise<{ answered: number; recorded: boolean }> {
  const answered = await db
    .select({ round: submissions.round, correct: submissions.isCorrect })
    .from(submissions)
    .where(
      and(eq(submissions.playerId, playerId), eq(submissions.puzzleDay, day)),
    );
  if (answered.length < ROUNDS_PER_DAY || par === null)
    return { answered: answered.length, recorded: false };

  const score = playerScore(answered);
  const beat = beatBoss(score, par);
  const recorded = await db
    .insert(dailyPlayerResults)
    .values({ playerId, puzzleDay: day, score, botPar: par, beatBoss: beat })
    .onConflictDoNothing()
    .returning({ playerId: dailyPlayerResults.playerId });
  if (recorded.length > 0)
    await incrementCounters(db, dayCounterKeys(day, beat));
  return { answered: answered.length, recorded: recorded.length > 0 };
}
