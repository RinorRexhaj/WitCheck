/**
 * Imports reviewed puzzle candidates into the database. Approved candidates
 * become `approved` puzzles, pending ones `draft`; rejected ones are skipped.
 * Re-importing updates draft/approved puzzles by slug and never touches a
 * puzzle that is already published or retired. Visual puzzles are drawn here,
 * once: the database and the site only ever hold the finished picture.
 */
import { and, inArray, sql } from "drizzle-orm";

import { parseAssets } from "@/lib/puzzles/assets";
import { assetLeaks, type PuzzleCandidate } from "@/lib/puzzles/candidate";
import { drawSvg } from "@/scripts/lib/png";

import { puzzleSubmissions, puzzles } from "./schema";
import type { Database } from "./types";

export type ImportSummary = {
  imported: number;
  skippedRejected: number;
  unchangedLocked: number;
};

/** Twice the widest a figure is shown, for sharp screens. */
const PICTURE_WIDTH = 1040;

/** What is stored for a candidate, checked against what players may receive. */
export function storedAssets(
  candidate: PuzzleCandidate,
): Record<string, unknown> {
  const { assets, roundType } = candidate;
  if (roundType !== "visual" || assets.kind !== "svg")
    return assets as Record<string, unknown>;
  const { png, width, height } = drawSvg(assets.svg, PICTURE_WIDTH);
  return parseAssets(roundType, {
    kind: "image",
    png: png.toString("base64"),
    width,
    height,
    alt: assets.alt,
  });
}

export async function importCandidates(
  db: Database,
  candidates: PuzzleCandidate[],
  options: {
    /**
     * Refuse a candidate whose player suggestion isn't in this database
     * (production, where a missing row means a wrong ID). Elsewhere (dev, CI)
     * the suggestion lives in production only: keep the credit, drop the link.
     */
    strictSubmissions?: boolean;
    warn?: (message: string) => void;
  } = {},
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

  // Suggested puzzles: find each suggestion's author (owner-only table).
  const submissionIds = importable.flatMap((c) =>
    c.submissionId ? [c.submissionId] : [],
  );
  const authors = new Map(
    submissionIds.length
      ? (
          await db
            .select({
              id: puzzleSubmissions.id,
              playerId: puzzleSubmissions.playerId,
            })
            .from(puzzleSubmissions)
            .where(inArray(puzzleSubmissions.id, submissionIds))
        ).map((row) => [row.id, row.playerId])
      : [],
  );
  for (const id of submissionIds) {
    if (authors.has(id)) continue;
    if (options.strictSubmissions)
      throw new Error(`No player suggestion ${id} in this database.`);
    options.warn?.(
      `Player suggestion ${id} isn't in this database: importing its puzzle with the credit but no author link.`,
    );
  }

  const rows = importable
    .filter((c) => !lockedSlugs.has(c.id))
    .map((c) => ({
      slug: c.id,
      roundType: c.roundType,
      prompt: c.prompt,
      options: c.options,
      answerKey: c.answerKey,
      answerRule: c.answerRule,
      assets: storedAssets(c),
      generator: c.generator as Record<string, unknown> | null,
      sourceNote: c.sourceNote,
      credit: c.credit ?? null,
      // Linked only when the suggestion is in this database (foreign key).
      submissionId:
        c.submissionId && authors.has(c.submissionId) ? c.submissionId : null,
      submitterPlayerId: c.submissionId
        ? (authors.get(c.submissionId) ?? null)
        : null,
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
        credit: sql`excluded.credit`,
        submissionId: sql`excluded.submission_id`,
        submitterPlayerId: sql`excluded.submitter_player_id`,
        status: sql`excluded.status`,
      },
      setWhere: inArray(puzzles.status, ["draft", "approved"]),
    });
  summary.imported = rows.length;
  return summary;
}
