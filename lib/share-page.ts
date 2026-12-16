import "server-only";

import { and, eq } from "drizzle-orm";

import { dailyPlayerResults, shares } from "@/db/schema";
import type { Database } from "@/db/types";
import { shareBossLabel } from "@/lib/game";
import {
  botSolved,
  loadDayResult,
  loadDayTally,
  type DayResult,
} from "@/lib/results";
import type { ShareInput } from "@/lib/share";
import { parsePuzzleDay, type PuzzleDay } from "@/lib/time";

const SHARE_ID = /^[0-9A-Za-z]{10}$/;

/** A shared card; the boss's side is null while it would give the par away. */
export type SharedCard = Omit<ShareInput, "par" | "aiRounds"> & {
  par: number | null;
  aiRounds: boolean[] | null;
};

export type SharedResult = {
  day: PuzzleDay;
  card: SharedCard;
  /** Who the boss was, for "Which AI is it?". Never secret. */
  boss: DayResult["boss"];
  /** True when the boss's score and squares are hidden from this viewer. */
  bossHidden: boolean;
  /** That day's finished games, for "Humanity is winning today". */
  dayTally: { beat: number; lost: number };
};

/**
 * The public, spoiler-free view of one shared day: scores and squares only.
 * Answers, choices and the player's ID never leave this function. On the
 * share's own day the boss's score (the par) and squares stay hidden until
 * the viewer has finished today (DECISIONS.md, 2026-12-08): the par is
 * secret until you finish. Pass `viewerId: null` for anonymous views such as
 * the preview image.
 */
export async function loadSharedResult(
  db: Database,
  id: string,
  viewer: { today: PuzzleDay; viewerId: string | null },
): Promise<SharedResult | null> {
  if (!SHARE_ID.test(id)) return null;
  const [share] = await db
    .select({ playerId: shares.playerId, day: shares.puzzleDay })
    .from(shares)
    .where(eq(shares.id, id));
  if (!share) return null;
  const day = parsePuzzleDay(share.day);
  if (!day) return null;

  const [result, tally] = await Promise.all([
    loadDayResult(db, share.playerId, day, { shareId: id }),
    loadDayTally(db, day),
  ]);
  if (!result?.finished || result.par === null) return null;
  const bossHidden =
    day === viewer.today &&
    !(viewer.viewerId && (await finishedDay(db, viewer.viewerId, day)));
  return {
    day,
    card: {
      gameNumber: result.gameNumber,
      bossName: shareBossLabel(result.boss),
      score: result.score,
      par: bossHidden ? null : result.par,
      meRounds: result.rounds.map((r) => r.correct),
      aiRounds: bossHidden ? null : result.rounds.map((r) => botSolved(r.bot)),
    },
    boss: result.boss,
    bossHidden,
    dayTally: tally.today,
  };
}

/** Whether a player has a recorded result (finished) for a day. */
async function finishedDay(
  db: Database,
  playerId: string,
  day: PuzzleDay,
): Promise<boolean> {
  const [row] = await db
    .select({ playerId: dailyPlayerResults.playerId })
    .from(dailyPlayerResults)
    .where(
      and(
        eq(dailyPlayerResults.playerId, playerId),
        eq(dailyPlayerResults.puzzleDay, day),
      ),
    )
    .limit(1);
  return row !== undefined;
}
