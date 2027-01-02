import "server-only";

import { connection } from "next/server";
import { cache } from "react";

import { getDb } from "@/lib/db";
import { getPlayerId } from "@/lib/player-server";
import {
  loadAnsweredDays,
  loadPlayerRecord,
  type AnsweredDay,
  type PlayerRecord,
} from "@/lib/results";
import { loadWeeklyRank, type WeeklyRank } from "@/lib/roster";
import { streak } from "@/lib/scoring";
import { puzzleDay, type PuzzleDay } from "@/lib/time";

/**
 * The cookie player's own days, streak, record and week. Each query runs at
 * most once per request, however many parts of a page (the header's streak,
 * the stats, the week) ask: the app has few database connections
 * (DATABASE_POOL_MAX). "Today" is the server's UTC day (rule 2).
 */
export const loadMyAnsweredDays = cache(async (): Promise<AnsweredDay[]> => {
  await connection();
  return loadAnsweredDays(getDb(), await getPlayerId());
});

export const loadMyStreak = async (): Promise<number> => {
  const days = await loadMyAnsweredDays();
  return streak(
    days.map((d) => d.day),
    puzzleDay(new Date()),
  );
};

export const loadMyRecord = cache(async (): Promise<PlayerRecord | null> => {
  const answered = await loadMyAnsweredDays();
  return loadPlayerRecord(
    getDb(),
    await getPlayerId(),
    puzzleDay(new Date()),
    undefined,
    answered,
  );
});

export const loadMyWeek = cache(
  async (): Promise<{ week: WeeklyRank; today: PuzzleDay }> => {
    await connection();
    const today = puzzleDay(new Date());
    const playerId = await getPlayerId();
    const finished = loadMyRecord().then((record) => record?.finished ?? []);
    return {
      week: await loadWeeklyRank(getDb(), playerId, today, finished),
      today,
    };
  },
);
