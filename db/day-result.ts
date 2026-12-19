/**
 * Counters and the day's result for one player, shared by the submit route
 * (after the last round) and `pnpm daily:set-par` (backfill). No
 * `server-only` import, so CLI scripts can use it too.
 */
import { randomBytes } from "node:crypto";

import { and, eq, sql } from "drizzle-orm";

import { ROUNDS_PER_DAY } from "@/lib/game";
import { beatBoss, playerScore } from "@/lib/scoring";

import {
  counters,
  dailyCountedIps,
  dailyPlayerResults,
  dailySetRounds,
  puzzles,
  shares,
  submissions,
} from "./schema";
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

/** Players who answered at least one round on a UTC day. */
export function playersCounterKey(day: string): string {
  return `day:${day}:players`;
}

/** Finished days won or lost against the boss, all-time and per UTC day. */
export function dayCounterKeys(day: string, beat: boolean): string[] {
  const outcome = beat ? "beat" : "lost";
  return [`days:${outcome}`, `day:${day}:days:${outcome}`];
}

/**
 * The player's share for a day, created once. A clash on the random ID (about
 * 1 in 2^59) retries with a new one instead of failing the last submit; DO
 * NOTHING on either key never aborts the surrounding transaction.
 */
export async function createShare(
  db: DatabaseOrTransaction,
  playerId: string,
  day: string,
  newId: () => string = newShareId,
): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const inserted = await db
      .insert(shares)
      .values({ id: newId(), playerId, puzzleDay: day })
      .onConflictDoNothing()
      .returning({ id: shares.id });
    if (inserted.length) return;
    const [existing] = await db
      .select({ id: shares.id })
      .from(shares)
      .where(and(eq(shares.playerId, playerId), eq(shares.puzzleDay, day)));
    if (existing) return;
  }
  throw new Error("could not create a unique share ID");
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
 * A player's cookie must be at least this old when a game finishes to count.
 * Only a first-ever game can fall short: the cookie starts at the first visit.
 */
export const MIN_COOKIE_AGE_MS = 30_000;
/** From first to last answer, a counted game takes at least this long. */
export const MIN_PLAY_MS = 20_000;
/** Counted games per IP (or IPv6 /64) per day. */
export const COUNTED_PER_IP_PER_DAY = 3;

/**
 * What the submit route knows about the request, to decide whether a finished
 * game counts toward public tallies. Without it (the set-par backfill, tests)
 * a game counts.
 */
export type CountingContext = {
  /** When the player's signed cookie was issued; null if unknown. */
  issuedAt: Date | null;
  /** `dayIpKey` of the client IP; null without a trusted proxy (no IP cap). */
  ipKey: string | null;
  now: Date;
};

/**
 * Whether a finished game counts publicly (DECISIONS.md, 2026-12-08):
 * an aged cookie, human-speed play, and a free slot in the IP's daily
 * allowance. The slot is taken atomically and only after the other checks.
 */
/**
 * Whether one of the day's puzzles came from this player's suggestion: they
 * knew that answer, so their game that day doesn't count publicly
 * (DECISIONS.md, 2026-12-10). Personal results are unaffected.
 */
export async function suggestedPuzzleOnDay(
  db: DatabaseOrTransaction,
  playerId: string,
  day: string,
): Promise<boolean> {
  const [row] = await db
    .select({ puzzleId: puzzles.id })
    .from(dailySetRounds)
    .innerJoin(puzzles, eq(puzzles.id, dailySetRounds.puzzleId))
    .where(
      and(
        eq(dailySetRounds.puzzleDay, day),
        eq(puzzles.submitterPlayerId, playerId),
      ),
    )
    .limit(1);
  return row !== undefined;
}

async function decideCounted(
  db: DatabaseOrTransaction,
  day: string,
  playMs: number,
  context: CountingContext,
): Promise<boolean> {
  const age = context.issuedAt
    ? context.now.getTime() - context.issuedAt.getTime()
    : -1;
  if (age < MIN_COOKIE_AGE_MS || playMs < MIN_PLAY_MS) return false;
  if (!context.ipKey) return true;
  const [slot] = await db
    .insert(dailyCountedIps)
    .values({ puzzleDay: day, ipKey: context.ipKey, games: 1 })
    .onConflictDoUpdate({
      target: [dailyCountedIps.puzzleDay, dailyCountedIps.ipKey],
      set: { games: sql`${dailyCountedIps.games} + 1` },
      setWhere: sql`${dailyCountedIps.games} < ${COUNTED_PER_IP_PER_DAY}`,
    })
    .returning({ games: dailyCountedIps.games });
  // Keep only today and yesterday: the keys exist for this cap, nothing else.
  if (Math.random() < 0.02)
    await db
      .delete(dailyCountedIps)
      .where(sql`${dailyCountedIps.puzzleDay} < ${day}::date - 1`);
  return slot !== undefined;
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
  options: { deferCounters?: boolean; counting?: CountingContext } = {},
): Promise<{
  answered: number;
  recorded: boolean;
  counted: boolean;
  counterKeys: string[];
}> {
  const answered = await db
    .select({
      round: submissions.round,
      correct: submissions.isCorrect,
      at: submissions.createdAt,
    })
    .from(submissions)
    .where(
      and(eq(submissions.playerId, playerId), eq(submissions.puzzleDay, day)),
    );
  // `par === null` can't happen on the submit path for new days (migration
  // 0007 refuses to publish a day without a par); kept as a defence.
  if (answered.length < ROUNDS_PER_DAY || par === null)
    return {
      answered: answered.length,
      recorded: false,
      counted: false,
      counterKeys: [],
    };
  const [existing] = await db
    .select({ playerId: dailyPlayerResults.playerId })
    .from(dailyPlayerResults)
    .where(
      and(
        eq(dailyPlayerResults.playerId, playerId),
        eq(dailyPlayerResults.puzzleDay, day),
      ),
    );
  if (existing)
    return {
      answered: answered.length,
      recorded: false,
      counted: false,
      counterKeys: [],
    };

  const times = answered.map((a) => a.at.getTime());
  const playMs = Math.max(...times) - Math.min(...times);
  // Checked first, so a suggester's game takes no per-IP slot.
  const counted =
    !(await suggestedPuzzleOnDay(db, playerId, day)) &&
    (options.counting
      ? await decideCounted(db, day, playMs, options.counting)
      : true);
  const score = playerScore(answered);
  const beat = beatBoss(score, par);
  const recorded = await db
    .insert(dailyPlayerResults)
    .values({
      playerId,
      puzzleDay: day,
      score,
      botPar: par,
      beatBoss: beat,
      counted,
    })
    .onConflictDoNothing()
    .returning({ playerId: dailyPlayerResults.playerId });
  // Public counters move only for counted games; personal results always.
  const keys = recorded.length > 0 && counted ? dayCounterKeys(day, beat) : [];
  if (recorded.length > 0) {
    if (!options.deferCounters && keys.length)
      await incrementCounters(db, keys);
    await createShare(db, playerId, day);
  }
  return {
    answered: answered.length,
    recorded: recorded.length > 0,
    counted: recorded.length > 0 && counted,
    counterKeys: options.deferCounters ? keys : [],
  };
}
