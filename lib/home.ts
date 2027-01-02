import "server-only";

import { and, count, eq } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";

import { submissions } from "@/db/schema";
import type { PublicDailySet } from "@/lib/contracts/daily";
import { getPublicDailySet } from "@/lib/daily";
import { getDb } from "@/lib/db";
import { getPlayerId } from "@/lib/player-server";
import { isReturningPlayer } from "@/lib/players";
import {
  loadDayResult,
  loadGlobalTally,
  loadPlayersOnDay,
  vsBoss,
  type GlobalTally,
  type PlayerRecord,
} from "@/lib/results";
import { ROUNDS_PER_DAY } from "@/lib/game";
import { loadMyRecord } from "@/lib/me";
import { shareInput } from "@/lib/my-day";
import type { ShareInput } from "@/lib/share";
import { msUntilReset, puzzleDay } from "@/lib/time";

export type HomeState = {
  set: PublicDailySet | null;
  returning: boolean;
  record: PlayerRecord | null;
  tally: GlobalTally;
  /** Anyone with at least one answer today, finished or not. */
  playersToday: number;
  /** Rounds this player has answered today. */
  answeredToday: number;
  /** Once today is finished: the player's score against the boss's par. */
  finishedToday: {
    score: number;
    par: number | null;
    beatBoss: boolean | null;
    /** Won or lost per round, for the tiles. */
    rounds: boolean[];
    /** What Share sends, once the par is known; and its public page. */
    share: ShareInput | null;
    sharePath: string | null;
  } | null;
  /** Until the next boss (00:00 UTC), from the server clock (rule 2). */
  msUntilReset: number;
};

/**
 * Today's set and whether this player is returning. Waits for a real request
 * (the day comes from the server clock in UTC) and is shared by the parts of
 * the page that need it. `preview=returning` previews the returning state in
 * development only.
 */
export const loadHomeState = cache(
  async (preview?: string): Promise<HomeState> => {
    await connection();
    const db = getDb();
    const now = new Date();
    const playerId = await getPlayerId();
    const today = puzzleDay(now);
    // One parallel phase; only a finished player needs a second query.
    const [set, returning, tally, playersToday, record, [mine]] =
      await Promise.all([
        getPublicDailySet(db, today, now),
        isReturningPlayer(db, playerId),
        loadGlobalTally(db, today),
        loadPlayersOnDay(db, today),
        loadMyRecord(),
        playerId
          ? db
              .select({ n: count() })
              .from(submissions)
              .where(
                and(
                  eq(submissions.puzzleDay, today),
                  eq(submissions.playerId, playerId),
                ),
              )
          : Promise.resolve([{ n: 0 }]),
      ]);
    const answered = mine?.n ?? 0;
    const day =
      answered >= ROUNDS_PER_DAY
        ? await loadDayResult(db, playerId, today)
        : null;
    const devPreview =
      process.env.NODE_ENV !== "production" && preview === "returning";
    return {
      set,
      returning: returning || devPreview,
      record: record && vsBoss(record, set?.boss.modelId),
      tally,
      playersToday,
      answeredToday: answered,
      finishedToday: day?.finished
        ? {
            score: day.score,
            par: day.par,
            beatBoss: day.beatBoss,
            rounds: day.rounds.map((r) => r.correct),
            share: shareInput(day),
            sharePath: day.shareId ? `/s/${day.shareId}` : null,
          }
        : null,
      msUntilReset: msUntilReset(now),
    };
  },
);

/** The single value of a search param, if present. */
export function firstParam(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
