import "server-only";

import { cacheLife } from "next/cache";

import type { PublicDailySet } from "@/lib/contracts/daily";
import { getPublicDailySet, loadDayHeader } from "@/lib/daily";
import { getDb } from "@/lib/db";
import type { PuzzleDay } from "@/lib/time";

/**
 * Cached reads of today's set. They hold the public payload only, never answers
 * or boss results (rule 1), and nothing about a player. Later days can already
 * be published, so always pass the server's current UTC day (rule 2); as the
 * cache key, it also brings in the new day's set at 00:00 UTC.
 */
async function cachedSet(today: PuzzleDay): Promise<PublicDailySet | null> {
  "use cache";
  // Refreshed every minute, so a puzzle corrected during the day soon shows.
  cacheLife("minutes");
  return getPublicDailySet(getDb(), today, new Date());
}

/**
 * Today's published set, or null if none is published yet. Its pictures can be
 * over 100 KB, too slow to fetch from the database on every visit to /play. A
 * cached "not yet" is never trusted: the database is asked again.
 */
export async function loadTodaysSet(
  today: PuzzleDay,
): Promise<PublicDailySet | null> {
  return (
    (await cachedSet(today)) ?? getPublicDailySet(getDb(), today, new Date())
  );
}

/**
 * Today's game number once the day is published, for the note on /days: the
 * home page shows it too, and nothing else about today is read (rule 1). A
 * published number never changes; "not yet" is asked again after a minute or so.
 */
export async function cachedTodaysNumber(
  today: PuzzleDay,
): Promise<number | null> {
  "use cache";
  const header = await loadDayHeader(getDb(), today, new Date());
  const number = header?.gameNumber ?? null;
  if (number === null) cacheLife("minutes");
  else cacheLife("hours");
  return number;
}
