import "server-only";

import { and, asc, eq, gte, isNotNull, lte, ne, sql } from "drizzle-orm";

import { dailyPlayerResults, dailySets, models } from "@/db/schema";
import type { Database } from "@/db/types";
import type { ModelTier } from "@/lib/game";
import type { FinishedDay } from "@/lib/results";
import { addDays, startOfPuzzleDay, type PuzzleDay } from "@/lib/time";

/** Fewer players than this this week: no percentage (it would mean little and say too much). */
export const MIN_RANKED_PLAYERS = 5;

export type BossAllTime = {
  modelId: string;
  displayName: string;
  tier: ModelTier;
  days: number;
  games: number;
  /** Counted games humans won and lost against this boss. */
  beat: number;
  lost: number;
  /** Finished games humans won against this boss, as a share; null with no games. */
  humanityWinRate: number | null;
  lastMet: string;
};

/** Every boss of a published day up to today, with humanity's record against it. */
export async function loadAllTimeBosses(
  db: Database,
  today: PuzzleDay,
  now: Date,
): Promise<BossAllTime[]> {
  const rows = await db
    .select({
      modelId: models.modelId,
      displayName: models.displayName,
      tier: models.tier,
      days: sql<number>`count(distinct ${dailySets.puzzleDay})`.mapWith(Number),
      games: sql<number>`count(${dailyPlayerResults.playerId})`.mapWith(Number),
      beat: sql<number>`count(${dailyPlayerResults.playerId}) filter (where ${dailyPlayerResults.beatBoss})`.mapWith(
        Number,
      ),
      lastMet: sql<string>`max(${dailySets.puzzleDay})::text`,
    })
    .from(dailySets)
    .innerJoin(models, eq(models.modelId, dailySets.bossModelId))
    .leftJoin(
      dailyPlayerResults,
      and(
        eq(dailyPlayerResults.puzzleDay, dailySets.puzzleDay),
        // Humanity's public record counts only counted games.
        eq(dailyPlayerResults.counted, true),
      ),
    )
    .where(
      and(
        lte(dailySets.puzzleDay, today),
        isNotNull(dailySets.publishedAt),
        lte(dailySets.publishedAt, now),
      ),
    )
    .groupBy(models.modelId, models.displayName, models.tier)
    .orderBy(asc(models.displayName));
  return rows.map((row) => ({
    ...row,
    lost: row.games - row.beat,
    humanityWinRate: row.games ? row.beat / row.games : null,
  }));
}

/** Monday (UTC) of the week that contains `day`. */
export function weekStart(day: PuzzleDay): PuzzleDay {
  const weekday = startOfPuzzleDay(day).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
}

/**
 * Share of the other ranked players with strictly fewer bosses slain, as a
 * whole percentage; null below MIN_RANKED_PLAYERS. Pure.
 */
export function betterThan(mine: number, everyone: number[]): number | null {
  return rankShare(everyone.filter((n) => n < mine).length, everyone.length);
}

/**
 * `fewer` of the other `players - 1` ranked players, as a whole percentage;
 * null below MIN_RANKED_PLAYERS. Pure.
 */
export function rankShare(fewer: number, players: number): number | null {
  if (players < MIN_RANKED_PLAYERS) return null;
  return Math.round((100 * fewer) / (players - 1));
}

export type WeeklyRank = {
  weekStart: string;
  /** Bosses this player beat this week (null: no finished day this week). */
  slain: number | null;
  players: number;
  betterThan: number | null;
  /** Mon–Sun of this week: true slain, false lost, null not finished. */
  days: { day: string; slain: boolean | null }[];
};

/**
 * This player's bosses slain this week (Mon–Sun UTC) against everyone's.
 * `finished` is the player's own finished days (`PlayerRecord`); it may still
 * be loading, as the other players are counted without it.
 */
export async function loadWeeklyRank(
  db: Database,
  playerId: string | null,
  today: PuzzleDay,
  finished: FinishedDay[] | Promise<FinishedDay[]>,
): Promise<WeeklyRank> {
  const start = weekStart(today);
  const perPlayer = db
    .select({
      slain:
        sql<number>`count(*) filter (where ${dailyPlayerResults.beatBoss})`.as(
          "slain",
        ),
    })
    .from(dailyPlayerResults)
    .where(
      and(
        gte(dailyPlayerResults.puzzleDay, start),
        lte(dailyPlayerResults.puzzleDay, today),
        // Others are ranked on publicly counted games only (DECISIONS.md,
        // 2026-12-08); your own number below uses all your games.
        eq(dailyPlayerResults.counted, true),
        playerId ? ne(dailyPlayerResults.playerId, playerId) : undefined,
      ),
    )
    .groupBy(dailyPlayerResults.playerId)
    .as("per_player");
  const [myDays, others] = await Promise.all([
    finished,
    // Everyone else, counted in SQL: how many slew 0, 1, … 7 bosses, so at
    // most eight rows back, however many play.
    db
      .select({
        slain: sql<number>`${perPlayer.slain}`.mapWith(Number),
        players: sql<number>`count(*)`.mapWith(Number),
      })
      .from(perPlayer)
      .groupBy(perPlayer.slain),
  ]);

  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    const mine = day <= today ? myDays.find((d) => d.day === day) : undefined;
    return { day, slain: mine ? mine.beatBoss : null };
  });
  const played = days.filter((d) => d.slain !== null);
  const slain = played.length ? played.filter((d) => d.slain).length : null;
  const count = (rows: typeof others) =>
    rows.reduce((sum, r) => sum + r.players, 0);
  const players = count(others) + (slain === null ? 0 : 1);
  return {
    weekStart: start,
    slain,
    players,
    betterThan:
      slain === null
        ? null
        : rankShare(count(others.filter((r) => r.slain < slain)), players),
    days,
  };
}
