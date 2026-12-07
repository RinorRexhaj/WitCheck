import "server-only";

import { and, count, countDistinct, eq } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";

import { submissions } from "@/db/schema";
import type { PublicDailySet } from "@/lib/contracts/daily";
import { getPublicDailySet } from "@/lib/daily";
import { getDb } from "@/lib/db";
import { getPlayerId } from "@/lib/player-server";
import { isReturningPlayer } from "@/lib/players";
import {
  loadGlobalTally,
  loadPlayerRecord,
  type GlobalTally,
  type PlayerRecord,
} from "@/lib/results";
import { puzzleDay } from "@/lib/time";

export type HomeState = {
  set: PublicDailySet | null;
  returning: boolean;
  record: PlayerRecord | null;
  tally: GlobalTally;
  playersToday: number;
  /** Rounds this player has answered today. */
  answeredToday: number;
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
    const [set, returning, tally, [players], [mine]] = await Promise.all([
      getPublicDailySet(db, today, now),
      isReturningPlayer(db, playerId),
      loadGlobalTally(db, today),
      db
        .select({ n: countDistinct(submissions.playerId) })
        .from(submissions)
        .where(eq(submissions.puzzleDay, today)),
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
    const record = await loadPlayerRecord(
      db,
      playerId,
      today,
      set?.boss.modelId,
    );
    const devPreview =
      process.env.NODE_ENV !== "production" && preview === "returning";
    return {
      set,
      returning: returning || devPreview,
      record,
      tally,
      playersToday: players?.n ?? 0,
      answeredToday: mine?.n ?? 0,
    };
  },
);

/** The single value of a search param, if present. */
export function firstParam(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
