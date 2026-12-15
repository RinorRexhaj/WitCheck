/**
 * Marks players as testers (`pnpm testers`), so the owner checking the site
 * doesn't use up a day's puzzles (DECISIONS.md, 2026-12-15). Only days that
 * end after the mark are affected: see `day_was_played` in migration 0015.
 */
import { and, count, eq, inArray, isNotNull, isNull, min } from "drizzle-orm";

import type { PuzzleDay } from "@/lib/time";

import { players, submissions } from "./schema";
import type { Database } from "./types";

export type DayPlayer = {
  id: string;
  firstAnswerAt: Date;
  answered: number;
  testerAt: Date | null;
};

/** Everyone who answered a round of `day`, earliest first. */
export async function listDayPlayers(
  db: Database,
  day: PuzzleDay,
): Promise<DayPlayer[]> {
  const first = min(submissions.createdAt);
  const rows = await db
    .select({
      id: players.id,
      firstAnswerAt: first,
      answered: count(),
      testerAt: players.testerAt,
    })
    .from(submissions)
    .innerJoin(players, eq(players.id, submissions.playerId))
    .where(eq(submissions.puzzleDay, day))
    .groupBy(players.id, players.testerAt)
    .orderBy(first);
  return rows.map((r) => ({ ...r, firstAnswerAt: r.firstAnswerAt! }));
}

/**
 * Marks or unmarks testers. An existing mark keeps its time. Returns the IDs
 * that changed and the IDs that match no player.
 */
export async function setTesters(
  db: Database,
  ids: string[],
  options: { tester: boolean; now?: Date },
): Promise<{ changed: string[]; unknown: string[] }> {
  if (ids.length === 0) return { changed: [], unknown: [] };
  return db.transaction(async (tx) => {
    const known = await tx
      .select({ id: players.id })
      .from(players)
      .where(inArray(players.id, ids));
    const changed = await tx
      .update(players)
      .set({ testerAt: options.tester ? (options.now ?? new Date()) : null })
      .where(
        and(
          inArray(players.id, ids),
          options.tester
            ? isNull(players.testerAt)
            : isNotNull(players.testerAt),
        ),
      )
      .returning({ id: players.id });
    const found = new Set(known.map((row) => row.id));
    return {
      changed: changed.map((row) => row.id).sort(),
      unknown: ids.filter((id) => !found.has(id)),
    };
  });
}
