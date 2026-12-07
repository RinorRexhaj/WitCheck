import "server-only";

import { eq } from "drizzle-orm";

import { shares } from "@/db/schema";
import type { Database } from "@/db/types";
import { botSolved, loadDayResult, loadGlobalTally } from "@/lib/results";
import type { ShareInput } from "@/lib/share";
import { parsePuzzleDay, type PuzzleDay } from "@/lib/time";

const SHARE_ID = /^[0-9A-Za-z]{10}$/;

export type SharedResult = {
  day: PuzzleDay;
  card: ShareInput;
  /** That day's finished games, for "Humanity is winning today". */
  dayTally: { beat: number; lost: number };
};

/**
 * The public, spoiler-free view of one shared day: scores and squares only.
 * Answers, choices and the player's ID never leave this function.
 */
export async function loadSharedResult(
  db: Database,
  id: string,
): Promise<SharedResult | null> {
  if (!SHARE_ID.test(id)) return null;
  const [share] = await db
    .select({ playerId: shares.playerId, day: shares.puzzleDay })
    .from(shares)
    .where(eq(shares.id, id));
  if (!share) return null;
  const day = parsePuzzleDay(share.day);
  if (!day) return null;

  const result = await loadDayResult(db, share.playerId, day);
  if (!result?.finished || result.par === null) return null;
  const tally = await loadGlobalTally(db, day);
  return {
    day,
    card: {
      gameNumber: result.gameNumber,
      bossName: result.boss.displayName,
      score: result.score,
      par: result.par,
      meRounds: result.rounds.map((r) => r.correct),
      aiRounds: result.rounds.map((r) => botSolved(r.bot)),
    },
    dayTally: tally.today,
  };
}
