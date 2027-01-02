import "server-only";

import { cacheLife } from "next/cache";

import { getDb } from "@/lib/db";
import { loadDayHeader } from "@/lib/daily";
import type { PuzzleDay } from "@/lib/time";

import {
  loadArchivedDay,
  loadArchiveIndex,
  loadArchiveSitemap,
  type ArchivedDay,
  type ArchiveEntry,
} from "./archive";

/**
 * Cached reads of the archive. "today" is part of every key, so a day can
 * only appear once the server's UTC day has moved past it, and a finished
 * day, which never changes, is served from cache afterwards.
 */
export async function cachedArchiveIndex(
  today: PuzzleDay,
): Promise<ArchiveEntry[]> {
  "use cache";
  cacheLife("hours");
  return loadArchiveIndex(getDb(), today);
}

export async function cachedArchivedDay(
  gameNumber: number,
  today: PuzzleDay,
): Promise<ArchivedDay | null> {
  "use cache";
  cacheLife("days");
  return loadArchivedDay(getDb(), gameNumber, today);
}

export async function cachedArchiveSitemap(
  today: PuzzleDay,
): Promise<{ gameNumber: number; day: string }[]> {
  "use cache";
  cacheLife("hours");
  return loadArchiveSitemap(getDb(), today);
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
