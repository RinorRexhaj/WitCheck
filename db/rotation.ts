/**
 * The puzzles a plan of days may use (`pnpm daily:rotation`): those with
 * results for the boss that this database can still schedule.
 */
import { and, asc, eq, inArray, not } from "drizzle-orm";

import type { RotationPuzzle } from "@/lib/rotation";

import { shownInPilot } from "./schedule";
import { modelResults, puzzles } from "./schema";
import type { Database } from "./types";

export async function loadRotationPuzzles(
  db: Database,
  modelId: string,
  /** Also puzzles already used or playtested here: for trying a plan only. */
  includeUsed = false,
): Promise<RotationPuzzle[]> {
  const rows = await db
    .select({
      slug: puzzles.slug,
      roundType: puzzles.roundType,
      runs: modelResults.runs,
      correct: modelResults.correct,
      unparseable: modelResults.unparseable,
      refused: modelResults.refused,
    })
    .from(puzzles)
    .innerJoin(modelResults, eq(modelResults.puzzleId, puzzles.id))
    .where(
      and(
        eq(modelResults.modelId, modelId),
        // Drafts stay in: a plan can be tried before its puzzles are approved.
        includeUsed
          ? undefined
          : and(
              inArray(puzzles.status, ["draft", "approved"]),
              not(shownInPilot),
            ),
      ),
    )
    .orderBy(asc(puzzles.slug));
  return rows.flatMap((r) =>
    r.slug
      ? [
          {
            slug: r.slug,
            roundType: r.roundType,
            correct: r.correct,
            graded: r.runs - r.unparseable - r.refused,
          },
        ]
      : [],
  );
}
