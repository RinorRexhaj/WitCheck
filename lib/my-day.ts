import "server-only";

import { connection } from "next/server";
import { cache } from "react";

import { getDb } from "@/lib/db";
import { shareBossLabel } from "@/lib/game";
import { loadMyRecord } from "@/lib/me";
import { getPlayerId } from "@/lib/player-server";
import {
  botSolved,
  loadDayResult,
  loadDayTally,
  vsBoss,
  type DayResult,
  type DayTally,
  type PlayerRecord,
} from "@/lib/results";
import type { ShareInput } from "@/lib/share";
import { puzzleDay } from "@/lib/time";

export type MyDay = {
  result: DayResult | null;
  record: PlayerRecord | null;
  tally: DayTally;
  /** Set once the day is finished and the par is known. */
  share: ShareInput | null;
  /** Path of the public share page, e.g. `/s/Ab3dE6gH9k`. */
  sharePath: string | null;
};

/**
 * What a finished day shares: null until it is finished and has a par, so
 * nothing about the boss leaves early (rule 1).
 */
export function shareInput(result: DayResult): ShareInput | null {
  if (!result.finished || result.par === null) return null;
  return {
    gameNumber: result.gameNumber,
    bossName: shareBossLabel(result.boss),
    score: result.score,
    par: result.par,
    meRounds: result.rounds.map((r) => r.correct),
    aiRounds: result.rounds.map((r) => botSolved(r.bot)),
  };
}

/** Today's result for the cookie player, their record, and the global tally. */
export const loadMyDay = cache(async (): Promise<MyDay> => {
  await connection();
  const db = getDb();
  const today = puzzleDay();
  const playerId = await getPlayerId();
  const result = await loadDayResult(db, playerId, today);
  const [record, tally] = await Promise.all([
    loadMyRecord(),
    loadDayTally(db, today),
  ]);
  const share = result ? shareInput(result) : null;
  const sharePath = result?.shareId ? `/s/${result.shareId}` : null;
  return {
    result,
    record: record && vsBoss(record, result?.boss.modelId),
    tally,
    share,
    sharePath,
  };
});
