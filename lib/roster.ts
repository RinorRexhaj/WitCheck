import "server-only";

import { and, asc, eq, gte, isNotNull, lte, sql } from "drizzle-orm";

import { dailyPlayerResults, dailySets, models } from "@/db/schema";
import type { Database } from "@/db/types";
import type { ModelTier } from "@/lib/game";
import { addDays, startOfPuzzleDay, type PuzzleDay } from "@/lib/time";

/** Fewer players than this this week: no percentage (it would mean little and say too much). */
export const MIN_RANKED_PLAYERS = 5;

export type BossAllTime = {
  modelId: string;
  displayName: string;
  tier: ModelTier;
  days: number;
  games: number;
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
  return rows.map(({ beat, ...row }) => ({
    ...row,
    humanityWinRate: row.games ? beat / row.games : null,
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
  if (everyone.length < MIN_RANKED_PLAYERS) return null;
  const others = everyone.length - 1;
  const fewer = everyone.filter((n) => n < mine).length;
  return Math.round((100 * fewer) / others);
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

/** This player's bosses slain this week (Mon–Sun UTC) against everyone's. */
export async function loadWeeklyRank(
  db: Database,
  playerId: string | null,
  today: PuzzleDay,
): Promise<WeeklyRank> {
  const start = weekStart(today);
  const rows = await db
    .select({
      playerId: dailyPlayerResults.playerId,
      slain:
        sql<number>`count(*) filter (where ${dailyPlayerResults.beatBoss})`.mapWith(
          Number,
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
      ),
    )
    .groupBy(dailyPlayerResults.playerId);
  const others = rows.filter((r) => r.playerId !== playerId);
  const myDays = playerId
    ? await db
        .select({
          day: dailyPlayerResults.puzzleDay,
          beat: dailyPlayerResults.beatBoss,
        })
        .from(dailyPlayerResults)
        .where(
          and(
            eq(dailyPlayerResults.playerId, playerId),
            gte(dailyPlayerResults.puzzleDay, start),
            lte(dailyPlayerResults.puzzleDay, today),
          ),
        )
    : [];
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i);
    const result = myDays.find((d) => d.day === day);
    return { day, slain: result ? result.beat : null };
  });
  const slain = myDays.length ? myDays.filter((d) => d.beat).length : null;
  const everyone = [
    ...others.map((r) => r.slain),
    ...(slain === null ? [] : [slain]),
  ];
  return {
    weekStart: start,
    slain,
    players: everyone.length,
    betterThan: slain === null ? null : betterThan(slain, everyone),
    days,
  };
}
