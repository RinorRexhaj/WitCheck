import "server-only";

import { connection } from "next/server";
import { cache } from "react";

import { getDb } from "@/lib/db";
import { getPlayerId } from "@/lib/player-server";
import { loadPlayerRecord, type PlayerRecord } from "@/lib/results";
import { loadWeeklyRank, type WeeklyRank } from "@/lib/roster";
import { puzzleDay, type PuzzleDay } from "@/lib/time";

/**
 * The cookie player's own record and week, loaded at most once per request
 * however many parts of a page (the header's streak, the stats, the week)
 * ask for them. "Today" is the server's UTC day (rule 2).
 */
export const loadMyRecord = cache(async (): Promise<PlayerRecord | null> => {
  await connection();
  return loadPlayerRecord(getDb(), await getPlayerId(), puzzleDay(new Date()));
});

export const loadMyWeek = cache(
  async (): Promise<{ week: WeeklyRank; today: PuzzleDay }> => {
    await connection();
    const today = puzzleDay(new Date());
    return {
      week: await loadWeeklyRank(getDb(), await getPlayerId(), today),
      today,
    };
  },
);
