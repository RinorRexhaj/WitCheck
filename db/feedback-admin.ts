/**
 * Offline review of player feedback (`pnpm feedback …`), run as the owner:
 * the app role can only insert feedback, never read it.
 */
import { and, desc, eq } from "drizzle-orm";

import { FEEDBACK_KINDS, FEEDBACK_STATUSES } from "@/lib/game";

import { feedback, puzzles } from "./schema";
import type { Database } from "./types";

export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export type FeedbackRow = typeof feedback.$inferSelect & {
  puzzleSlug: string | null;
};

/** Feedback, newest first, optionally of one status and kind. */
export async function listFeedback(
  db: Database,
  filter: { status?: FeedbackStatus; kind?: FeedbackKind } = {},
): Promise<FeedbackRow[]> {
  const rows = await db
    .select({ row: feedback, puzzleSlug: puzzles.slug })
    .from(feedback)
    .leftJoin(puzzles, eq(puzzles.id, feedback.puzzleId))
    .where(
      and(
        filter.status ? eq(feedback.status, filter.status) : undefined,
        filter.kind ? eq(feedback.kind, filter.kind) : undefined,
      ),
    )
    .orderBy(desc(feedback.createdAt));
  return rows.map(({ row, puzzleSlug }) => ({ ...row, puzzleSlug }));
}

export type PuzzleReports = {
  puzzleId: string;
  /** The candidate ID, or null for seed puzzles. */
  slug: string | null;
  reports: FeedbackRow[];
};

/**
 * Puzzle reports grouped by puzzle, most-reported first, so a disputed
 * puzzle stands out (CLAUDE.md rule 8). Reports without a puzzle link (the
 * round wasn't answered) are left out.
 */
export function groupPuzzleReports(rows: FeedbackRow[]): PuzzleReports[] {
  const groups = new Map<string, PuzzleReports>();
  for (const row of rows) {
    if (row.kind !== "puzzle" || !row.puzzleId) continue;
    const group = groups.get(row.puzzleId) ?? {
      puzzleId: row.puzzleId,
      slug: row.puzzleSlug,
      reports: [],
    };
    group.reports.push(row);
    groups.set(row.puzzleId, group);
  }
  return [...groups.values()].sort(
    (a, b) => b.reports.length - a.reports.length,
  );
}

/** Records a review decision; returns false for an unknown ID. */
export async function setFeedbackStatus(
  db: Database,
  id: string,
  status: FeedbackStatus,
  note: string | null,
): Promise<boolean> {
  const updated = await db
    .update(feedback)
    .set({ status, reviewNote: note })
    .where(eq(feedback.id, id))
    .returning({ id: feedback.id });
  return updated.length > 0;
}
