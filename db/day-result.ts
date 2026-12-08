/**
 * Counters and the day's result for one player, shared by the submit route
 * (after the last round) and `pnpm daily:set-par` (backfill). No
 * `server-only` import, so CLI scripts can use it too.
 */
import { randomBytes } from "node:crypto";

import { and, eq, sql } from "drizzle-orm";

import { ROUNDS_PER_DAY } from "@/lib/game";
import { beatBoss, playerScore } from "@/lib/scoring";

import { counters, dailyPlayerResults, shares, submissions } from "./schema";
import type { DatabaseOrTransaction } from "./types";

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** A random 10-character share ID (about 59 bits), never derived from the player. */
export function newShareId(): string {
  // 248 = 4 × 62, so `byte % 62` stays uniform; larger bytes are skipped.
  let id = "";
  while (id.length < 10) {
    for (const byte of randomBytes(16)) {
      if (byte < 248 && id.length < 10) id += BASE62[byte % 62];
    }
  }
  return id;
}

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
 * the par is set, with a share ID for the public share page. Idempotent: an existing result is left alone, and the day
 * counters move only when a result is newly recorded. Call inside the
 * transaction that holds the player's lock.
 */
export async function recordDayResult(
  db: DatabaseOrTransaction,
  playerId: string,
  day: string,
  par: number | null,
  /**
   * Return the day-counter keys instead of incrementing them, so the caller
   * can bump every counter in one statement at the end of its transaction
   * (the counter rows are global, so they're held for as short as possible).
   */
  options: { deferCounters?: boolean } = {},
): Promise<{ answered: number; recorded: boolean; counterKeys: string[] }> {
  const answered = await db
    .select({ round: submissions.round, correct: submissions.isCorrect })
    .from(submissions)
    .where(
      and(eq(submissions.playerId, playerId), eq(submissions.puzzleDay, day)),
    );
  if (answered.length < ROUNDS_PER_DAY || par === null)
    return { answered: answered.length, recorded: false, counterKeys: [] };

  const score = playerScore(answered);
  const beat = beatBoss(score, par);
  const recorded = await db
    .insert(dailyPlayerResults)
    .values({ playerId, puzzleDay: day, score, botPar: par, beatBoss: beat })
    .onConflictDoNothing()
    .returning({ playerId: dailyPlayerResults.playerId });
  const keys = recorded.length > 0 ? dayCounterKeys(day, beat) : [];
  if (recorded.length > 0) {
    if (!options.deferCounters) await incrementCounters(db, keys);
    await db
      .insert(shares)
      .values({ id: newShareId(), playerId, puzzleDay: day })
      .onConflictDoNothing({ target: [shares.playerId, shares.puzzleDay] });
  }
  return {
    answered: answered.length,
    recorded: recorded.length > 0,
    counterKeys: options.deferCounters ? keys : [],
  };
}
