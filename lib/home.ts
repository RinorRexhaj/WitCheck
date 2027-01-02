import "server-only";

import { connection } from "next/server";
import { cache } from "react";

import { loadDayHeader, type DayHeader } from "@/lib/daily";
import { getDb } from "@/lib/db";
import { getPlayerId } from "@/lib/player-server";
import {
  loadDayResult,
  loadGlobalTally,
  vsBoss,
  type AnsweredDay,
  type GlobalTally,
  type PlayerRecord,
} from "@/lib/results";
import { ROUNDS_PER_DAY } from "@/lib/game";
import { loadMyAnsweredDays, loadMyRecord, loadMyWeek } from "@/lib/me";
import { shareInput } from "@/lib/my-day";
import type { WeeklyRank } from "@/lib/roster";
import type { ShareInput } from "@/lib/share";
import { msUntilReset, puzzleDay, type PuzzleDay } from "@/lib/time";

export type HomeState = {
  set: DayHeader | null;
  returning: boolean;
  record: PlayerRecord | null;
  /** This week, for a player with a record. */
  week: { week: WeeklyRank; today: PuzzleDay } | null;
  tally: GlobalTally;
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
    // One parallel phase, few queries: a new player (most visitors after a
    // link spreads) has no record, week or result to load.
    const mine = loadMyAnsweredDays();
    const answeredOn = (days: AnsweredDay[]) =>
      days.find((d) => d.day === today)?.answers ?? 0;
    const [set, tally, answeredDays, record, week, day] = await Promise.all([
      loadDayHeader(db, today, now),
      loadGlobalTally(db, today),
      mine,
      loadMyRecord(),
      mine.then((days) => (days.length > 0 ? loadMyWeek() : null)),
      mine.then((days) =>
        answeredOn(days) >= ROUNDS_PER_DAY
          ? loadDayResult(db, playerId, today)
          : null,
      ),
    ]);
    const devPreview =
      process.env.NODE_ENV !== "production" && preview === "returning";
    return {
      set,
      returning: answeredDays.length > 0 || devPreview,
      record: record && vsBoss(record, set?.boss.modelId),
      week,
      tally,
      answeredToday: answeredOn(answeredDays),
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
