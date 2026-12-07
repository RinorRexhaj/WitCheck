import "server-only";

import { and, asc, eq, isNotNull, lte, sql } from "drizzle-orm";

import {
  dailySetRounds,
  dailySets,
  modelRuns,
  models,
  type RunSource,
} from "@/db/schema";
import type { Database } from "@/db/types";
import type { ModelTier } from "@/lib/game";
import type { PuzzleDay } from "@/lib/time";

/** One stored run, reduced to how it was made (never what it answered). */
export type RunMeta = {
  puzzleId: string;
  source: RunSource;
  modelIdVerified: boolean;
  settings: Record<string, unknown>;
  runAt: Date;
};

export type RunSummary = {
  totalRuns: number;
  sources: RunSource[];
  /** True only when every run's exact model ID was confirmed. */
  allVerified: boolean;
  /** Distinct values per setting, as shown; "not recorded" when missing. */
  settings: {
    reasoning: string[];
    maxTokens: string[];
    systemPrompt: string[];
    apps: string[];
    modelShown: string[];
    modelIdShown: string[];
  };
  runsPerPuzzle: { min: number; max: number } | null;
  firstRunAt: string | null;
  lastRunAt: string | null;
};

const NOT_RECORDED = "not recorded";

function distinct(values: unknown[], none = NOT_RECORDED): string[] {
  const shown = values.map((v) =>
    v === null || v === undefined || v === "" ? none : String(v),
  );
  return [...new Set(shown)].sort();
}

/** How a boss's runs were made: sources, settings, counts and dates. Pure. */
export function summarizeRuns(runs: RunMeta[]): RunSummary {
  const perPuzzle = new Map<string, number>();
  for (const run of runs)
    perPuzzle.set(run.puzzleId, (perPuzzle.get(run.puzzleId) ?? 0) + 1);
  const counts = [...perPuzzle.values()];
  const times = runs.map((r) => r.runAt.getTime()).sort((a, b) => a - b);
  const manual = runs.filter((r) => r.source === "manual_chat");
  const pick = (key: string, from = runs) => from.map((r) => r.settings[key]);
  return {
    totalRuns: runs.length,
    sources: [...new Set(runs.map((r) => r.source))].sort(),
    allVerified: runs.length > 0 && runs.every((r) => r.modelIdVerified),
    settings: {
      reasoning: distinct(pick("reasoning")),
      maxTokens: distinct(pick("max_tokens"), "no limit set"),
      systemPrompt: distinct(pick("system_prompt"), "none"),
      apps: distinct(pick("app", manual)),
      modelShown: distinct(pick("model_shown", manual)),
      modelIdShown: distinct(pick("model_id_shown", manual)),
    },
    runsPerPuzzle: counts.length
      ? { min: Math.min(...counts), max: Math.max(...counts) }
      : null,
    firstRunAt: times.length ? new Date(times[0]!).toISOString() : null,
    lastRunAt: times.length ? new Date(times.at(-1)!).toISOString() : null,
  };
}

export type TodayRules = {
  day: string;
  gameNumber: number;
  boss: {
    modelId: string;
    provider: string;
    displayName: string;
    tier: ModelTier;
  };
  runs: RunSummary;
};

/**
 * How today's boss was run on today's puzzles. Only how the runs were made:
 * no responses, answers or pass rates (CLAUDE.md rule 1).
 */
export async function loadTodayRules(
  db: Database,
  day: PuzzleDay,
  now: Date,
): Promise<TodayRules | null> {
  const [set] = await db
    .select({
      day: dailySets.puzzleDay,
      gameNumber: dailySets.gameNumber,
      modelId: models.modelId,
      provider: models.provider,
      displayName: models.displayName,
      tier: models.tier,
    })
    .from(dailySets)
    .innerJoin(models, eq(models.modelId, dailySets.bossModelId))
    .where(
      and(
        eq(dailySets.puzzleDay, day),
        isNotNull(dailySets.publishedAt),
        lte(dailySets.publishedAt, now),
      ),
    );
  if (!set) return null;
  const runs = await db
    .select({
      puzzleId: modelRuns.puzzleId,
      source: modelRuns.source,
      modelIdVerified: modelRuns.modelIdVerified,
      settings: modelRuns.settings,
      runAt: modelRuns.runAt,
    })
    .from(modelRuns)
    .innerJoin(dailySetRounds, eq(dailySetRounds.puzzleId, modelRuns.puzzleId))
    .where(
      and(
        eq(dailySetRounds.puzzleDay, day),
        eq(modelRuns.modelId, set.modelId),
      ),
    );
  const { modelId, provider, displayName, tier } = set;
  return {
    day: set.day,
    gameNumber: set.gameNumber,
    boss: { modelId, provider, displayName, tier },
    runs: summarizeRuns(runs),
  };
}

export type BossHistoryRow = {
  modelId: string;
  displayName: string;
  provider: string;
  tier: ModelTier;
  days: number;
  firstDay: string;
  lastDay: string;
  sources: RunSource[];
};

/** Every boss of a published day up to today, with how its runs were made. */
export async function loadBossHistory(
  db: Database,
  today: PuzzleDay,
  now: Date,
): Promise<BossHistoryRow[]> {
  const rows = await db
    .select({
      modelId: models.modelId,
      displayName: models.displayName,
      provider: models.provider,
      tier: models.tier,
      days: sql<number>`count(distinct ${dailySets.puzzleDay})`.mapWith(Number),
      firstDay: sql<string>`min(${dailySets.puzzleDay})::text`,
      lastDay: sql<string>`max(${dailySets.puzzleDay})::text`,
      sources: sql<
        RunSource[]
      >`coalesce(array_agg(distinct ${modelRuns.source}) filter (where ${modelRuns.source} is not null), '{}')`,
    })
    .from(dailySets)
    .innerJoin(models, eq(models.modelId, dailySets.bossModelId))
    .leftJoin(dailySetRounds, eq(dailySetRounds.puzzleDay, dailySets.puzzleDay))
    .leftJoin(
      modelRuns,
      and(
        eq(modelRuns.puzzleId, dailySetRounds.puzzleId),
        eq(modelRuns.modelId, dailySets.bossModelId),
      ),
    )
    .where(
      and(
        lte(dailySets.puzzleDay, today),
        isNotNull(dailySets.publishedAt),
        lte(dailySets.publishedAt, now),
      ),
    )
    .groupBy(models.modelId, models.displayName, models.provider, models.tier)
    .orderBy(asc(models.displayName));
  return rows.map((r) => ({ ...r, sources: [...r.sources].sort() }));
}
