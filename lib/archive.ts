import "server-only";

import { and, asc, desc, eq, gt, isNotNull, lt, lte, sql } from "drizzle-orm";

import {
  dailyPlayerResults,
  dailySetRounds,
  dailySets,
  modelResults,
  modelRuns,
  models,
  puzzles,
  submissions,
  type RunSource,
} from "@/db/schema";
import type { Database } from "@/db/types";
import { MIN_PUBLIC_COUNT, type ModelTier, type RoundType } from "@/lib/game";
import { parseAssets, type PuzzleAsset } from "@/lib/puzzles/assets";
import { bossSolved, roundPoints } from "@/lib/scoring";
import type { PuzzleDay } from "@/lib/time";

/**
 * The public archive of finished days (DECISIONS.md, 2026-12-11; CLAUDE.md
 * rule 1). A day appears only once it is over: before today (server UTC,
 * rule 2), published, with a par, and only if someone played it: an unplayed
 * day's puzzles may be used again (DECISIONS.md, 2026-12-15). Human numbers come from counted games only
 * and are hidden below MIN_PUBLIC_COUNT. No player data leaves this module.
 */

/** Humans' won/lost games for a day, or null below MIN_PUBLIC_COUNT. */
export type HumanTally = { beat: number; lost: number } | null;

export type ArchiveEntry = {
  gameNumber: number;
  day: string;
  boss: { displayName: string; tier: ModelTier };
  par: number;
  humans: HumanTally;
};

export type ArchivedRun = {
  runIndex: number;
  rawResponse: string;
  parsedAnswer: string | null;
  parseStatus: "parsed" | "unparseable" | "refused";
  isCorrect: boolean | null;
  source: RunSource;
  modelIdVerified: boolean;
  runAt: string;
};

export type ArchivedRound = {
  round: number;
  points: number;
  roundType: RoundType;
  prompt: string;
  options: { key: string; label: string }[];
  assets: PuzzleAsset;
  correctAnswer: string;
  answerRule: string | null;
  credit: string | null;
  bot: {
    runs: number;
    correct: number;
    graded: number;
    modalWrongAnswer: string | null;
    solved: boolean;
  };
  runs: ArchivedRun[];
  /** Counted players who got it right, or null below MIN_PUBLIC_COUNT. */
  humans: { correct: number; total: number } | null;
};

export type ArchivedDay = ArchiveEntry & {
  boss: ArchiveEntry["boss"] & { provider: string; modelId: string };
  rounds: ArchivedRound[];
  previous: number | null;
  next: number | null;
};

/**
 * Conditions every archived day meets: finished, published, with a par and
 * played. The last one is a safety net for rule 1: whatever else happens, a
 * day never shows answers to puzzles that are on today's set or a later one.
 */
const finished = (today: PuzzleDay) =>
  and(
    lt(dailySets.puzzleDay, today),
    isNotNull(dailySets.publishedAt),
    isNotNull(dailySets.botPar),
    sql`public.day_was_played(${dailySets.puzzleDay})`,
    sql`not exists (
      select 1 from daily_set_rounds mine
      join daily_set_rounds again on again.puzzle_id = mine.puzzle_id
      where mine.puzzle_day = ${dailySets.puzzleDay}
        and again.puzzle_day >= ${today}::date
    )`,
  );

function tally(beat: number, lost: number): HumanTally {
  return beat + lost < MIN_PUBLIC_COUNT ? null : { beat, lost };
}

/** Counted games won and lost per day, for the given days. */
async function humanTallies(
  db: Database,
  days: string[],
): Promise<Map<string, HumanTally>> {
  if (days.length === 0) return new Map();
  const rows = await db
    .select({
      day: dailyPlayerResults.puzzleDay,
      beat: sql<number>`count(*) filter (where ${dailyPlayerResults.beatBoss})`.mapWith(
        Number,
      ),
      total: sql<number>`count(*)`.mapWith(Number),
    })
    .from(dailyPlayerResults)
    .where(
      and(
        eq(dailyPlayerResults.counted, true),
        sql`${dailyPlayerResults.puzzleDay} in (${sql.join(
          days.map((d) => sql`${d}::date`),
          sql`, `,
        )})`,
      ),
    )
    .groupBy(dailyPlayerResults.puzzleDay);
  return new Map(rows.map((r) => [r.day, tally(r.beat, r.total - r.beat)]));
}

/** Finished days, newest first. */
export async function loadArchiveIndex(
  db: Database,
  today: PuzzleDay,
): Promise<ArchiveEntry[]> {
  const sets = await db
    .select({
      gameNumber: dailySets.gameNumber,
      day: dailySets.puzzleDay,
      par: dailySets.botPar,
      displayName: models.displayName,
      tier: models.tier,
    })
    .from(dailySets)
    .innerJoin(models, eq(models.modelId, dailySets.bossModelId))
    .where(finished(today))
    .orderBy(desc(dailySets.puzzleDay));
  const humans = await humanTallies(
    db,
    sets.map((s) => s.day),
  );
  return sets.map((s) => ({
    gameNumber: s.gameNumber,
    day: s.day,
    boss: { displayName: s.displayName, tier: s.tier },
    par: s.par!,
    humans: humans.get(s.day) ?? null,
  }));
}

/** One finished day in full, or null if it isn't finished (or doesn't exist). */
export async function loadArchivedDay(
  db: Database,
  gameNumber: number,
  today: PuzzleDay,
): Promise<ArchivedDay | null> {
  if (!Number.isInteger(gameNumber) || gameNumber < 1) return null;
  const [set] = await db
    .select({
      gameNumber: dailySets.gameNumber,
      day: dailySets.puzzleDay,
      par: dailySets.botPar,
      modelId: models.modelId,
      provider: models.provider,
      displayName: models.displayName,
      tier: models.tier,
    })
    .from(dailySets)
    .innerJoin(models, eq(models.modelId, dailySets.bossModelId))
    .where(and(eq(dailySets.gameNumber, gameNumber), finished(today)));
  if (!set) return null;

  const rows = await db
    .select({
      round: dailySetRounds.round,
      puzzleId: puzzles.id,
      roundType: puzzles.roundType,
      prompt: puzzles.prompt,
      options: puzzles.options,
      assets: puzzles.assets,
      answerKey: puzzles.answerKey,
      answerRule: puzzles.answerRule,
      credit: puzzles.credit,
      runs: modelResults.runs,
      correct: modelResults.correct,
      unparseable: modelResults.unparseable,
      refused: modelResults.refused,
      modalWrongAnswer: modelResults.modalWrongAnswer,
    })
    .from(dailySetRounds)
    .innerJoin(puzzles, eq(puzzles.id, dailySetRounds.puzzleId))
    .leftJoin(
      modelResults,
      and(
        eq(modelResults.puzzleId, puzzles.id),
        eq(modelResults.modelId, set.modelId),
      ),
    )
    .where(eq(dailySetRounds.puzzleDay, set.day))
    .orderBy(asc(dailySetRounds.round));

  const runs = await db
    .select({
      puzzleId: modelRuns.puzzleId,
      runIndex: modelRuns.runIndex,
      rawResponse: modelRuns.rawResponse,
      parsedAnswer: modelRuns.parsedAnswer,
      parseStatus: modelRuns.parseStatus,
      isCorrect: modelRuns.isCorrect,
      source: modelRuns.source,
      modelIdVerified: modelRuns.modelIdVerified,
      runAt: modelRuns.runAt,
    })
    .from(modelRuns)
    .innerJoin(
      dailySetRounds,
      and(
        eq(dailySetRounds.puzzleId, modelRuns.puzzleId),
        eq(dailySetRounds.puzzleDay, set.day),
      ),
    )
    .where(eq(modelRuns.modelId, set.modelId))
    .orderBy(asc(modelRuns.runIndex), asc(modelRuns.runAt));

  // Per-round answers from counted games only (the public record).
  const human = await db
    .select({
      round: submissions.round,
      correct:
        sql<number>`count(*) filter (where ${submissions.isCorrect})`.mapWith(
          Number,
        ),
      total: sql<number>`count(*)`.mapWith(Number),
    })
    .from(submissions)
    .innerJoin(
      dailyPlayerResults,
      and(
        eq(dailyPlayerResults.playerId, submissions.playerId),
        eq(dailyPlayerResults.puzzleDay, submissions.puzzleDay),
        eq(dailyPlayerResults.counted, true),
      ),
    )
    .where(eq(submissions.puzzleDay, set.day))
    .groupBy(submissions.round);
  const humanByRound = new Map(human.map((h) => [h.round, h]));

  const [previous] = await db
    .select({ gameNumber: dailySets.gameNumber })
    .from(dailySets)
    .where(and(finished(today), lt(dailySets.puzzleDay, set.day)))
    .orderBy(desc(dailySets.puzzleDay))
    .limit(1);
  const [next] = await db
    .select({ gameNumber: dailySets.gameNumber })
    .from(dailySets)
    .where(and(finished(today), gt(dailySets.puzzleDay, set.day)))
    .orderBy(asc(dailySets.puzzleDay))
    .limit(1);

  const tallies = await humanTallies(db, [set.day]);
  return {
    gameNumber: set.gameNumber,
    day: set.day,
    par: set.par!,
    boss: {
      displayName: set.displayName,
      tier: set.tier,
      provider: set.provider,
      modelId: set.modelId,
    },
    humans: tallies.get(set.day) ?? null,
    previous: previous?.gameNumber ?? null,
    next: next?.gameNumber ?? null,
    rounds: rows.map((r) => {
      const total = r.runs ?? 0;
      const graded = total - (r.unparseable ?? 0) - (r.refused ?? 0);
      const bot = {
        runs: total,
        correct: r.correct ?? 0,
        graded,
        modalWrongAnswer: r.modalWrongAnswer ?? null,
      };
      const h = humanByRound.get(r.round);
      return {
        round: r.round,
        points: roundPoints(r.round),
        roundType: r.roundType,
        prompt: r.prompt,
        options: r.options.map((o) => ({ key: o.key, label: o.label })),
        assets: parseAssets(r.roundType, r.assets),
        correctAnswer: r.answerKey,
        answerRule: r.answerRule,
        credit: r.credit,
        bot: { ...bot, solved: bossSolved(bot) },
        runs: runs
          .filter((run) => run.puzzleId === r.puzzleId)
          .map((run) => ({
            runIndex: run.runIndex,
            rawResponse: run.rawResponse,
            parsedAnswer: run.parsedAnswer,
            parseStatus: run.parseStatus,
            isCorrect: run.isCorrect,
            source: run.source,
            modelIdVerified: run.modelIdVerified,
            runAt: run.runAt.toISOString(),
          })),
        humans:
          h && h.total >= MIN_PUBLIC_COUNT
            ? { correct: h.correct, total: h.total }
            : null,
      };
    }),
  };
}

/** Finished days for the sitemap: game number and day (newest first). */
export async function loadArchiveSitemap(
  db: Database,
  today: PuzzleDay,
): Promise<{ gameNumber: number; day: string }[]> {
  return db
    .select({ gameNumber: dailySets.gameNumber, day: dailySets.puzzleDay })
    .from(dailySets)
    .where(and(finished(today), lte(dailySets.publishedAt, sql`now()`)))
    .orderBy(desc(dailySets.puzzleDay));
}
