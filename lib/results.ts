import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  lte,
  sql,
} from "drizzle-orm";

import { playersCounterKey } from "@/db/day-result";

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
import {
  NAMES_ON_MAIN_SCREENS,
  ROUNDS_PER_DAY,
  type ModelTier,
  type RoundType,
} from "@/lib/game";
import { parseAssets } from "@/lib/puzzles/assets";
import {
  bossSolved,
  maxScore,
  playerScore,
  roundPoints,
  streak,
} from "@/lib/scoring";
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
  /** "Puzzle idea by …" for a player's suggestion; null otherwise. */
  credit: string | null;
};

export type DayResult = {
  day: string;
  gameNumber: number;
  boss: {
    modelId: string;
    displayName: string;
    provider: string;
    tier: ModelTier;
  };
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

/** Whether the boss "solved" a round (lib/scoring `bossSolved`). */
export const botSolved = (bot: RevealedRound["bot"]): boolean =>
  bossSolved(bot);

/**
 * This player's results for one day. Answers, bot results and the par are
 * revealed only for what the player has already submitted (CLAUDE.md rule 1).
 */
export async function loadDayResult(
  db: Database,
  playerId: string | null,
  day: PuzzleDay,
  /** The share ID, when the caller already has it (skips a lookup). */
  known?: { shareId: string },
): Promise<DayResult | null> {
  const [set] = await db
    .select({
      day: dailySets.puzzleDay,
      gameNumber: dailySets.gameNumber,
      botPar: dailySets.botPar,
      modelId: models.modelId,
      displayName: models.displayName,
      provider: models.provider,
      tier: models.tier,
    })
    .from(dailySets)
    .innerJoin(models, eq(models.modelId, dailySets.bossModelId))
    .where(
      and(
        eq(dailySets.puzzleDay, day),
        // A scheduled but unpublished day has no result yet: /results then
        // says "no boss today yet", like /play (review L3).
        isNotNull(dailySets.publishedAt),
        lte(dailySets.publishedAt, sql`now()`),
      ),
    );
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
          credit: puzzles.credit,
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
      credit: r.credit,
    };
  });
  const finished = rounds.length === ROUNDS_PER_DAY;
  const score = playerScore(rounds);
  const par = finished ? set.botPar : null;
  const [share] = known
    ? [{ id: known.shareId }]
    : finished && playerId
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
      provider: set.provider,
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

/** A day the player finished, and whether they beat its boss. */
export type FinishedDay = { day: string; beatBoss: boolean };

export type PlayerRecord = {
  /** Consecutive days with at least one answer, finished or not. */
  streak: number;
  /** Days with at least one answer, finished or not. */
  daysPlayed: number;
  /** Every finished day, in no set order (the week card uses this week's). */
  finished: FinishedDay[];
  bossesSlain: number;
  roundsWon: { correct: number; total: number };
  /** Wins and losses against one boss, or against all of them (`vsBoss`). */
  vsBoss: { wins: number; losses: number };
  byBoss: {
    modelId: string;
    displayName: string;
    tier: ModelTier;
    wins: number;
    losses: number;
  }[];
};

/**
 * The wins and losses the main screens show. While they name the model: those
 * against it. While they only say "the boss": all of them, so a change of
 * model never resets the number under an unchanged label. Pure.
 */
export function vsBoss(
  record: PlayerRecord,
  bossModelId: string | undefined,
  perModel = NAMES_ON_MAIN_SCREENS,
): PlayerRecord {
  const counted = record.byBoss.filter(
    (b) => !perModel || b.modelId === bossModelId,
  );
  return {
    ...record,
    vsBoss: {
      wins: counted.reduce((sum, b) => sum + b.wins, 0),
      losses: counted.reduce((sum, b) => sum + b.losses, 0),
    },
  };
}

/** A day the player answered at least one round of. */
export type AnsweredDay = { day: string; answers: number; correct: number };

/** Every day this player has answered something, newest first. */
export async function loadAnsweredDays(
  db: Database,
  playerId: string | null,
): Promise<AnsweredDay[]> {
  if (!playerId) return [];
  return db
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
}

/** A player's streak and records. Null for a player with no submissions. */
export async function loadPlayerRecord(
  db: Database,
  playerId: string | null,
  today: PuzzleDay,
  bossModelId?: string,
  /** The player's answered days, when the caller already has them. */
  answered?: AnsweredDay[],
): Promise<PlayerRecord | null> {
  if (!playerId) return null;
  const days = answered ?? (await loadAnsweredDays(db, playerId));
  if (days.length === 0) return null;

  const results = await db
    .select({
      day: dailyPlayerResults.puzzleDay,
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
    finished: results.map(({ day, beatBoss }) => ({ day, beatBoss })),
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

export type DayTally = {
  /** Finished player-days won and lost against the boss, all-time. */
  allTime: { beat: number; lost: number };
  today: { beat: number; lost: number };
};

export type GlobalTally = DayTally & {
  /** Anyone with at least one answer today, finished or not (a counter). */
  playersToday: number;
  /**
   * Days on which more finished players beat the boss than lost to it,
   * including today while it is still being played.
   */
  daysHumansWon: number;
};

/** The value of each counter, 0 for one that has not started. */
async function loadCounters(
  db: Database,
  keys: string[],
): Promise<(key: string) => number> {
  const rows = await db
    .select({ key: counters.key, value: counters.value })
    .from(counters)
    .where(inArray(counters.key, keys));
  return (key) => rows.find((r) => r.key === key)?.value ?? 0;
}

const tallyKeys = (day: PuzzleDay) => ({
  allBeat: "days:beat",
  allLost: "days:lost",
  dayBeat: `day:${day}:days:beat`,
  dayLost: `day:${day}:days:lost`,
});

function dayTally(day: PuzzleDay, value: (key: string) => number): DayTally {
  const keys = tallyKeys(day);
  return {
    allTime: { beat: value(keys.allBeat), lost: value(keys.allLost) },
    today: { beat: value(keys.dayBeat), lost: value(keys.dayLost) },
  };
}

/** The all-time and one day's won/lost counters: four exact keys. */
export async function loadDayTally(
  db: Database,
  day: PuzzleDay,
): Promise<DayTally> {
  return dayTally(day, await loadCounters(db, Object.values(tallyKeys(day))));
}

/**
 * Days on which more finished players beat the boss than lost to it: one
 * primary-key lookup per scheduled day, never a scan of all counters.
 */
export async function loadDaysHumansWon(db: Database): Promise<number> {
  const day = sql`to_char(${dailySets.puzzleDay}, 'YYYY-MM-DD')`;
  const beat = sql`(select ${counters.value} from ${counters} where ${counters.key} = 'day:' || ${day} || ':days:beat')`;
  const lost = sql`(select ${counters.value} from ${counters} where ${counters.key} = 'day:' || ${day} || ':days:lost')`;
  const [row] = await db
    .select({ n: count() })
    .from(dailySets)
    .where(sql`coalesce(${beat}, 0) > coalesce(${lost}, 0)`);
  return row?.n ?? 0;
}

/** The day tally, today's players and days humans won (the home page). */
export async function loadGlobalTally(
  db: Database,
  today: PuzzleDay,
): Promise<GlobalTally> {
  const playersKey = playersCounterKey(today);
  const [value, daysHumansWon] = await Promise.all([
    loadCounters(db, [...Object.values(tallyKeys(today)), playersKey]),
    loadDaysHumansWon(db),
  ]);
  return {
    ...dayTally(today, value),
    playersToday: value(playersKey),
    daysHumansWon,
  };
}
