import "server-only";

import { connection } from "next/server";
import { cache } from "react";

import type { PublicDailySet } from "@/lib/contracts/daily";
import { getPublicDailySet } from "@/lib/daily";
import { getDb } from "@/lib/db";
import { getPlayerId } from "@/lib/player-server";
import { isReturningPlayer } from "@/lib/players";
import { puzzleDay } from "@/lib/time";

export type HomeState = { set: PublicDailySet | null; returning: boolean };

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
    const [set, returning] = await Promise.all([
      getPublicDailySet(db, puzzleDay(now), now),
      isReturningPlayer(db, playerId),
    ]);
    const devPreview =
      process.env.NODE_ENV !== "production" && preview === "returning";
    return { set, returning: returning || devPreview };
  },
);

/** The single value of a search param, if present. */
export function firstParam(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
