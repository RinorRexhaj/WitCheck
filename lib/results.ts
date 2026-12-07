import "server-only";

import { and, asc, count, desc, eq, like, sql } from "drizzle-orm";

import {
  counters,
  dailyPlayerResults,
  dailySetRounds,
  dailySets,
  modelResults,
  models,
  puzzles,
  shares,
  submissions,
} from "@/db/schema";
import type { Database } from "@/db/types";
import { ROUNDS_PER_DAY, type ModelTier, type RoundType } from "@/lib/game";
import { parseAssets } from "@/lib/puzzles/assets";
import { maxScore, playerScore, roundPoints, streak } from "@/lib/scoring";
import type { PuzzleDay } from "@/lib/time";

export type RevealedRound = {
  round: number;
  roundType: RoundType;
  puzzleId: string;
  /** The puzzle's question (shown only for answered rounds). */
  prompt: string;
  options: { key: string; label: string }[];
  /** Grid rounds: each option's grid, to show the picture instead of words. */
  optionGrids: Record<string, number[][]> | null;
  choice: string;
  correct: boolean;
  correctAnswer: string;
  points: number;
  bot: {
    runs: number;
    correct: number;
    graded: number;
    modalWrongAnswer: string | null;
  };
};

export type DayResult = {
  day: string;
  gameNumber: number;
  boss: { modelId: string; displayName: string; tier: ModelTier };
  /** Only rounds this player has answered: nothing else is revealed. */
  rounds: RevealedRound[];
  finished: boolean;
  score: number;
  maxScore: number;
  /** The boss's par, only once the player has finished (and the par is set). */
  par: number | null;
  beatBoss: boolean | null;
  /** The public share page ID (`/s/<id>`), once the day's result is recorded. */
  shareId: string | null;
};

/** A grid round's option grids (only for rounds the player answered). */
function gridsOf(
  roundType: RoundType,
  assets: unknown,
): Record<string, number[][]> | null {
  if (roundType !== "grid_rule") return null;
  const parsed = parseAssets(roundType, assets);
  return parsed.kind === "grids" ? parsed.optionGrids : null;
}

/** Whether the boss "solved" a round on the share card: right in most graded runs. */
export function botSolved(bot: RevealedRound["bot"]): boolean {
  return bot.graded > 0 && bot.correct * 2 > bot.graded;
}

/**
 * This player's results for one day. Answers, bot results and the par are
 * revealed only for what the player has already submitted (CLAUDE.md rule 1).
 */
export async function loadDayResult(
  db: Database,
  playerId: string | null,
  day: PuzzleDay,
): Promise<DayResult | null> {
  const [set] = await db
    .select({
      day: dailySets.puzzleDay,
      gameNumber: dailySets.gameNumber,
      botPar: dailySets.botPar,
      modelId: models.modelId,
      displayName: models.displayName,
      tier: models.tier,
    })
    .from(dailySets)
    .innerJoin(models, eq(models.modelId, dailySets.bossModelId))
    .where(eq(dailySets.puzzleDay, day));
  if (!set) return null;

  const rows = playerId
    ? await db
        .select({
          round: submissions.round,
          choice: submissions.choice,
          correct: submissions.isCorrect,
          puzzleId: puzzles.id,
          roundType: puzzles.roundType,
          options: puzzles.options,
          assets: puzzles.assets,
          prompt: puzzles.prompt,
          correctAnswer: puzzles.answerKey,
          runs: modelResults.runs,
          botCorrect: modelResults.correct,
          unparseable: modelResults.unparseable,
          refused: modelResults.refused,
          modalWrongAnswer: modelResults.modalWrongAnswer,
        })
        .from(submissions)
        .innerJoin(
          dailySetRounds,
          and(
            eq(dailySetRounds.puzzleDay, submissions.puzzleDay),
            eq(dailySetRounds.round, submissions.round),
          ),
        )
        .innerJoin(puzzles, eq(puzzles.id, dailySetRounds.puzzleId))
        .leftJoin(
          modelResults,
          and(
            eq(modelResults.puzzleId, puzzles.id),
            eq(modelResults.modelId, set.modelId),
          ),
        )
        .where(
          and(
            eq(submissions.playerId, playerId),
            eq(submissions.puzzleDay, day),
          ),
        )
        .orderBy(asc(submissions.round))
    : [];

  const rounds: RevealedRound[] = rows.map((r) => {
    const runs = r.runs ?? 0;
    return {
      round: r.round,
      roundType: r.roundType,
      puzzleId: r.puzzleId,
      prompt: r.prompt,
      options: r.options.map((o) => ({ key: o.key, label: o.label })),
      optionGrids: gridsOf(r.roundType, r.assets),
      choice: r.choice,
      correct: r.correct,
      correctAnswer: r.correctAnswer,
      points: roundPoints(r.round),
      bot: {
        runs,
        correct: r.botCorrect ?? 0,
        graded: runs - (r.unparseable ?? 0) - (r.refused ?? 0),
        modalWrongAnswer: r.modalWrongAnswer ?? null,
      },
    };
  });
  const finished = rounds.length === ROUNDS_PER_DAY;
  const score = playerScore(rounds);
  const par = finished ? set.botPar : null;
  const [share] =
    finished && playerId
      ? await db
          .select({ id: shares.id })
          .from(shares)
          .where(and(eq(shares.playerId, playerId), eq(shares.puzzleDay, day)))
      : [];
  return {
    day: set.day,
    gameNumber: set.gameNumber,
    boss: {
      modelId: set.modelId,
      displayName: set.displayName,
      tier: set.tier,
    },
    rounds,
    finished,
    score,
    maxScore: maxScore(),
    par,
    beatBoss: par === null ? null : score > par,
    shareId: share?.id ?? null,
  };
}

export type PlayerRecord = {
  streak: number;
  daysPlayed: number;
  bossesSlain: number;
  roundsWon: { correct: number; total: number };
  /** Wins and losses against one boss (the given model). */
  vsBoss: { wins: number; losses: number };
  byBoss: {
    modelId: string;
    displayName: string;
    tier: ModelTier;
    wins: number;
    losses: number;
  }[];
};

/** A player's streak and records. Null for a player with no submissions. */
export async function loadPlayerRecord(
  db: Database,
  playerId: string | null,
  today: PuzzleDay,
  bossModelId?: string,
): Promise<PlayerRecord | null> {
  if (!playerId) return null;
  const days = await db
    .select({
      day: submissions.puzzleDay,
      answers: count(),
      correct:
        sql<number>`count(*) filter (where ${submissions.isCorrect})`.mapWith(
          Number,
        ),
    })
    .from(submissions)
    .where(eq(submissions.playerId, playerId))
    .groupBy(submissions.puzzleDay)
    .orderBy(desc(submissions.puzzleDay));
  if (days.length === 0) return null;

  const results = await db
    .select({
      modelId: models.modelId,
      displayName: models.displayName,
      tier: models.tier,
      beatBoss: dailyPlayerResults.beatBoss,
    })
    .from(dailyPlayerResults)
    .innerJoin(dailySets, eq(dailySets.puzzleDay, dailyPlayerResults.puzzleDay))
    .innerJoin(models, eq(models.modelId, dailySets.bossModelId))
    .where(eq(dailyPlayerResults.playerId, playerId));

  const byBoss = new Map<string, PlayerRecord["byBoss"][number]>();
  for (const r of results) {
    const entry = byBoss.get(r.modelId) ?? {
      modelId: r.modelId,
      displayName: r.displayName,
      tier: r.tier,
      wins: 0,
      losses: 0,
    };
    if (r.beatBoss) entry.wins++;
    else entry.losses++;
    byBoss.set(r.modelId, entry);
  }
  const vs = bossModelId ? byBoss.get(bossModelId) : undefined;
  return {
    streak: streak(
      days.map((d) => d.day),
      today,
    ),
    daysPlayed: days.length,
    bossesSlain: results.filter((r) => r.beatBoss).length,
    roundsWon: {
      correct: days.reduce((sum, d) => sum + d.correct, 0),
      total: days.reduce((sum, d) => sum + d.answers, 0),
    },
    vsBoss: { wins: vs?.wins ?? 0, losses: vs?.losses ?? 0 },
    byBoss: [...byBoss.values()].sort((a, b) =>
      a.displayName.localeCompare(b.displayName),
    ),
  };
}

export type GlobalTally = {
  /** Finished player-days won and lost against the boss, all-time. */
  allTime: { beat: number; lost: number };
  today: { beat: number; lost: number };
  /** Days on which more finished players beat the boss than lost to it. */
  daysHumansWon: number;
};

export async function loadGlobalTally(
  db: Database,
  today: PuzzleDay,
): Promise<GlobalTally> {
  const rows = await db
    .select({ key: counters.key, value: counters.value })
    .from(counters)
    .where(like(counters.key, "%days:%"));
  const value = (key: string) => rows.find((r) => r.key === key)?.value ?? 0;
  const perDay = new Map<string, { beat: number; lost: number }>();
  for (const r of rows) {
    const match = /^day:(\d{4}-\d{2}-\d{2}):days:(beat|lost)$/.exec(r.key);
    if (!match) continue;
    const entry = perDay.get(match[1]!) ?? { beat: 0, lost: 0 };
    entry[match[2] as "beat" | "lost"] = r.value;
    perDay.set(match[1]!, entry);
  }
  return {
    allTime: { beat: value("days:beat"), lost: value("days:lost") },
    today: {
      beat: value(`day:${today}:days:beat`),
      lost: value(`day:${today}:days:lost`),
    },
    daysHumansWon: [...perDay.values()].filter((d) => d.beat > d.lost).length,
  };
}
