/**
 * Sets a day's par from the boss's results and, optionally, publishes the
 * day (`pnpm daily:set-par`). A par is set once and never changed (trigger in
 * migration 0007); results are then recorded for anyone who already
 * finished the day, so no finished day is left out of streaks and records.
 */
import { and, asc, count, eq, isNull } from "drizzle-orm";

import { ROUNDS_PER_DAY } from "@/lib/game";
import { botPar, isWinnable } from "@/lib/scoring";
import { startOfPuzzleDay, type PuzzleDay } from "@/lib/time";

import { recordDayResult } from "./day-result";
import { dailySetRounds, dailySets, modelResults, submissions } from "./schema";
import type { Database } from "./types";

export type SetParSummary = {
  day: PuzzleDay;
  par: number;
  /** False when the same par was already set. */
  parSet: boolean;
  published: boolean;
  /** Finished players whose result was recorded now. */
  backfilled: number;
};

export async function setPar(
  db: Database,
  day: PuzzleDay,
  options: { publish: boolean },
): Promise<SetParSummary> {
  return db.transaction(async (tx) => {
    const [set] = await tx
      .select({
        botPar: dailySets.botPar,
        publishedAt: dailySets.publishedAt,
        bossModelId: dailySets.bossModelId,
      })
      .from(dailySets)
      .where(eq(dailySets.puzzleDay, day));
    if (!set) throw new Error(`No daily set for ${day}.`);

    const rounds = await tx
      .select({
        round: dailySetRounds.round,
        runs: modelResults.runs,
        correct: modelResults.correct,
        unparseable: modelResults.unparseable,
        refused: modelResults.refused,
      })
      .from(dailySetRounds)
      .leftJoin(
        modelResults,
        and(
          eq(modelResults.puzzleId, dailySetRounds.puzzleId),
          eq(modelResults.modelId, set.bossModelId),
        ),
      )
      .where(eq(dailySetRounds.puzzleDay, day))
      .orderBy(asc(dailySetRounds.round));
    const withResults = rounds.flatMap((r) =>
      r.runs === null
        ? []
        : [
            {
              round: r.round,
              runs: r.runs,
              correct: r.correct ?? 0,
              unparseable: r.unparseable ?? 0,
              refused: r.refused ?? 0,
            },
          ],
    );
    const computed = botPar(withResults);
    if (computed.incomplete) {
      const missing = rounds
        .filter((r) => {
          const graded =
            (r.runs ?? 0) - (r.unparseable ?? 0) - (r.refused ?? 0);
          return graded <= 0;
        })
        .map((r) => r.round);
      throw new Error(
        `${set.bossModelId} has no graded runs for round(s) ${missing.join(", ")} of ${day}; import its results first.`,
      );
    }
    const par = computed.par;
    if (set.botPar !== null && set.botPar !== par)
      throw new Error(
        `${day} already has par ${set.botPar} (results now give ${par}); a par never changes.`,
      );

    // A par can't be changed later: refuse a day nobody could win.
    if (set.botPar === null && !isWinnable(par))
      throw new Error(
        `Not setting the par of ${day}: it would be ${par}, so nobody could win. Nothing was saved; the day needs other puzzles.`,
      );

    const parSet = set.botPar === null;
    if (parSet)
      await tx
        .update(dailySets)
        .set({ botPar: par })
        .where(eq(dailySets.puzzleDay, day));

    let published = set.publishedAt !== null;
    if (options.publish && !published) {
      await tx
        .update(dailySets)
        .set({ publishedAt: startOfPuzzleDay(day) })
        .where(
          and(eq(dailySets.puzzleDay, day), isNull(dailySets.publishedAt)),
        );
      published = true;
    }

    // Anyone who answered every round before the par existed. Since migration
    // 0007 a day can't be published without a par, so this only finds players
    // on older days; kept as a defence.
    const finished = await tx
      .select({ playerId: submissions.playerId })
      .from(submissions)
      .where(eq(submissions.puzzleDay, day))
      .groupBy(submissions.playerId)
      .having(eq(count(), ROUNDS_PER_DAY));
    let backfilled = 0;
    for (const { playerId } of finished) {
      const { recorded } = await recordDayResult(tx, playerId, day, par);
      if (recorded) backfilled++;
    }

    return { day, par, parSet, published, backfilled };
  });
}
