import "server-only";

import { inArray } from "drizzle-orm";

import { counters } from "@/db/schema";
import type { Database } from "@/db/types";
import type { StatsResponse } from "@/lib/contracts/api";
import type { PuzzleDay } from "@/lib/time";

export async function getStats(
  db: Database,
  day: PuzzleDay,
): Promise<StatsResponse> {
  const keys = {
    allCorrect: "answers:correct",
    allWrong: "answers:wrong",
    dayCorrect: `day:${day}:correct`,
    dayWrong: `day:${day}:wrong`,
  };
  const rows = await db
    .select()
    .from(counters)
    .where(inArray(counters.key, Object.values(keys)));
  const value = (key: string) =>
    rows.find((row) => row.key === key)?.value ?? 0;
  return {
    allTime: { correct: value(keys.allCorrect), wrong: value(keys.allWrong) },
    today: {
      day,
      correct: value(keys.dayCorrect),
      wrong: value(keys.dayWrong),
    },
  };
}
