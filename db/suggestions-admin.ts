/**
 * Offline review of player suggestions (`pnpm submissions …`), run as the
 * owner: the app role can only insert suggestions, never read them.
 */
import { asc, eq } from "drizzle-orm";

import { SUGGESTION_STATUSES } from "@/lib/game";
import { parseCandidate, type PuzzleCandidate } from "@/lib/puzzles/candidate";

import { puzzleSubmissions } from "./schema";
import type { Database } from "./types";

export type SuggestionRow = typeof puzzleSubmissions.$inferSelect;
export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];

/** Suggestions, oldest first, optionally of one status. */
export async function listSuggestions(
  db: Database,
  status?: SuggestionStatus,
): Promise<SuggestionRow[]> {
  return db
    .select()
    .from(puzzleSubmissions)
    .where(status ? eq(puzzleSubmissions.status, status) : undefined)
    .orderBy(asc(puzzleSubmissions.createdAt));
}

/** Records a review decision; returns false for an unknown ID. */
export async function setSuggestionStatus(
  db: Database,
  id: string,
  status: SuggestionStatus,
  note: string | null,
): Promise<boolean> {
  const updated = await db
    .update(puzzleSubmissions)
    .set({ status, reviewNote: note })
    .where(eq(puzzleSubmissions.id, id))
    .returning({ id: puzzleSubmissions.id });
  return updated.length > 0;
}

/** The credit line for a suggestion: its name, or "a player". */
export function creditFor(row: Pick<SuggestionRow, "creditName">): string {
  return row.creditName ?? "a player";
}

/**
 * A pending text candidate (altered classic) drafted from a suggestion, as a
 * starting point: the reviewer rewrites it for a fresh surface before
 * approving it. Other kinds need a drawing; build those with a generator and
 * add `credit` and `submissionId` by hand.
 */
export function suggestionToCandidate(
  row: SuggestionRow,
  candidateId: string,
): PuzzleCandidate {
  const keys = ["A", "B", "C"] as const;
  const source = row.sourceNote ? `; source: ${row.sourceNote}` : "";
  return parseCandidate({
    id: candidateId,
    roundType: "altered_classic",
    prompt: row.prompt,
    options: keys.map((key, index) => ({ key, label: row.options[index] })),
    answerKey: row.answerKey,
    answerRule: row.explanation,
    assets: { kind: "none" },
    generator: null,
    sourceNote:
      `Player suggestion ${row.id.slice(0, 8)}, credit ${creditFor(row)}${source}`.slice(
        0,
        500,
      ),
    credit: creditFor(row),
    submissionId: row.id,
    review: "pending",
  });
}
