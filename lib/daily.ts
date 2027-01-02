import "server-only";

import { and, asc, eq, isNotNull, lte } from "drizzle-orm";

import { dailySetRounds, dailySets, models, puzzles } from "@/db/schema";
import type { Database } from "@/db/types";
import {
  publicDailySetSchema,
  type PublicDailySet,
} from "@/lib/contracts/daily";
import { parseAssets } from "@/lib/puzzles/assets";
import type { PuzzleDay } from "@/lib/time";

type SetRow = {
  day: string;
  gameNumber: number;
  modelId: string;
  displayName: string;
  provider: string;
  tier: PublicDailySet["boss"]["tier"];
};

type RoundRow = {
  round: number;
  roundType: PublicDailySet["rounds"][number]["roundType"];
  prompt: string;
  options: { key: string; label: string }[];
  assets: Record<string, unknown>;
};

/** Picks the public fields explicitly. */
function toDayHeader(set: SetRow): DayHeader {
  return {
    day: set.day,
    gameNumber: set.gameNumber,
    boss: {
      modelId: set.modelId,
      displayName: set.displayName,
      provider: set.provider,
      tier: set.tier,
    },
  };
}

/**
 * Builds the public payload by picking fields explicitly, then validates it
 * against the strict schema, so nothing else can slip through.
 */
export function toPublicDailySet(
  set: SetRow,
  rounds: RoundRow[],
): PublicDailySet {
  return publicDailySetSchema.parse({
    ...toDayHeader(set),
    rounds: rounds.map((round) => ({
      round: round.round,
      roundType: round.roundType,
      prompt: round.prompt,
      options: round.options.map((option) => ({
        key: option.key,
        label: option.label,
      })),
      // Validated against the allowlist for this round type.
      assets: parseAssets(round.roundType, round.assets),
    })),
  });
}

/** What the day is and who its boss is, without the puzzles. */
export type DayHeader = Pick<PublicDailySet, "day" | "gameNumber" | "boss">;

/** The row behind a published day, or undefined if none is published yet. */
async function loadSetRow(
  db: Database,
  day: PuzzleDay,
  now: Date,
): Promise<SetRow | undefined> {
  const [set] = await db
    .select({
      day: dailySets.puzzleDay,
      gameNumber: dailySets.gameNumber,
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
        isNotNull(dailySets.publishedAt),
        lte(dailySets.publishedAt, now),
      ),
    );
  return set;
}

/**
 * A published day's number and boss, or null if none is published yet. For
 * pages that don't show the puzzles: their pictures can be over 100 KB a day,
 * which is slow to fetch from the database on every visit.
 */
export async function loadDayHeader(
  db: Database,
  day: PuzzleDay,
  now: Date,
): Promise<DayHeader | null> {
  const set = await loadSetRow(db, day, now);
  return set ? toDayHeader(set) : null;
}

/**
 * Today's published set for players, or null if none is published yet. The
 * queries select public columns only; answer keys never leave the database
 * here.
 */
export async function getPublicDailySet(
  db: Database,
  day: PuzzleDay,
  now: Date,
): Promise<PublicDailySet | null> {
  const set = await loadSetRow(db, day, now);
  if (!set) return null;

  const rounds = await db
    .select({
      round: dailySetRounds.round,
      roundType: puzzles.roundType,
      prompt: puzzles.prompt,
      options: puzzles.options,
      assets: puzzles.assets,
    })
    .from(dailySetRounds)
    .innerJoin(puzzles, eq(puzzles.id, dailySetRounds.puzzleId))
    .where(eq(dailySetRounds.puzzleDay, day))
    .orderBy(asc(dailySetRounds.round));

  return toPublicDailySet(set, rounds);
}
