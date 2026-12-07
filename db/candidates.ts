/**
 * Imports reviewed puzzle candidates into the database. Approved candidates
 * become `approved` puzzles, pending ones `draft`; rejected ones are skipped.
 * Re-importing updates draft/approved puzzles by slug and never touches a
 * puzzle that is already published or retired.
 */
import { and, inArray, sql } from "drizzle-orm";

import { assetLeaks, type PuzzleCandidate } from "@/lib/puzzles/candidate";

import { puzzles } from "./schema";
import type { Database } from "./types";

export type ImportSummary = {
  imported: number;
  skippedRejected: number;
  unchangedLocked: number;
};

export async function importCandidates(
  db: Database,
  candidates: PuzzleCandidate[],
): Promise<ImportSummary> {
  for (const candidate of candidates) {
    const leaks = assetLeaks(candidate);
    if (leaks.length > 0) {
      throw new Error(`${candidate.id}: ${leaks.join("; ")}`);
    }
  }

  const importable = candidates.filter((c) => c.review !== "rejected");
  const summary: ImportSummary = {
    imported: 0,
    skippedRejected: candidates.length - importable.length,
    unchangedLocked: 0,
  };
  if (importable.length === 0) return summary;

  const locked = await db
    .select({ slug: puzzles.slug })
    .from(puzzles)
    .where(
      and(
        inArray(
          puzzles.slug,
          importable.map((c) => c.id),
        ),
        inArray(puzzles.status, ["published", "retired"]),
      ),
    );
  const lockedSlugs = new Set(locked.map((row) => row.slug));

  const rows = importable
    .filter((c) => !lockedSlugs.has(c.id))
    .map((c) => ({
      slug: c.id,
      roundType: c.roundType,
      prompt: c.prompt,
      options: c.options,
      answerKey: c.answerKey,
      answerRule: c.answerRule,
      assets: c.assets as Record<string, unknown>,
      generator: c.generator as Record<string, unknown> | null,
      sourceNote: c.sourceNote,
      status:
        c.review === "approved" ? ("approved" as const) : ("draft" as const),
    }));
  summary.unchangedLocked = importable.length - rows.length;
  if (rows.length === 0) return summary;

  await db
    .insert(puzzles)
    .values(rows)
    .onConflictDoUpdate({
      target: puzzles.slug,
      set: {
        roundType: sql`excluded.round_type`,
        prompt: sql`excluded.prompt`,
        options: sql`excluded.options`,
        answerKey: sql`excluded.answer_key`,
        answerRule: sql`excluded.answer_rule`,
        assets: sql`excluded.assets`,
        generator: sql`excluded.generator`,
        sourceNote: sql`excluded.source_note`,
        status: sql`excluded.status`,
      },
      setWhere: inArray(puzzles.status, ["draft", "approved"]),
    });
  summary.imported = rows.length;
  return summary;
}
