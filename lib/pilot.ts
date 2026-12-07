/**
 * M1 pilot playtests: anonymous sessions over approved puzzles. Answers are
 * graded on the server and never revealed per puzzle; a finished session
 * shows only its total score (so testers cannot pass answers around).
 */
import "server-only";

import { and, asc, count, eq, isNull, sql } from "drizzle-orm";

import {
  pilotResponses,
  pilotSessionPuzzles,
  pilotSessions,
  puzzles,
} from "@/db/schema";
import type { Database } from "@/db/types";
import type { RoundType } from "@/lib/game";
import { parseAssets, type PuzzleAsset } from "@/lib/puzzles/assets";

/** Round types in the pilot (predict-the-bot needs bot results first). */
export const PILOT_ROUND_TYPES: RoundType[] = [
  "physics",
  "altered_classic",
  "shell_game",
  "grid_rule",
];
export const PILOT_PER_TYPE = 5;
/** Answers slower than this are stored capped; the browser's clock is not trusted further. */
export const PILOT_MAX_MS = 10 * 60 * 1000;

export type PilotPuzzle = {
  id: string;
  roundType: RoundType;
  prompt: string;
  options: { key: string; label: string }[];
  assets: PuzzleAsset;
};

export type PilotState =
  | { status: "not_found" }
  | { status: "finished"; total: number; correct: number }
  | { status: "playing"; total: number; position: number; puzzle: PilotPuzzle };

/** Picks up to PILOT_PER_TYPE approved puzzles per round type at random. */
export async function createPilotSession(
  db: Database,
  playerId: string | null,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const chosen: string[] = [];
    for (const type of PILOT_ROUND_TYPES) {
      const rows = await tx
        .select({ id: puzzles.id })
        .from(puzzles)
        .where(and(eq(puzzles.status, "approved"), eq(puzzles.roundType, type)))
        .orderBy(sql`random()`)
        .limit(PILOT_PER_TYPE);
      chosen.push(...rows.map((row) => row.id));
    }
    if (chosen.length === 0) return null;
    // Interleave round types in a random order.
    const order = chosen
      .map((id) => ({ id, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map((entry) => entry.id);
    const [session] = await tx
      .insert(pilotSessions)
      .values({ playerId })
      .returning({ id: pilotSessions.id });
    await tx.insert(pilotSessionPuzzles).values(
      order.map((puzzleId, index) => ({
        sessionId: session!.id,
        position: index + 1,
        puzzleId,
      })),
    );
    return session!.id;
  });
}

export async function pilotState(
  db: Database,
  sessionId: string,
): Promise<PilotState> {
  const [session] = await db
    .select()
    .from(pilotSessions)
    .where(eq(pilotSessions.id, sessionId));
  if (!session) return { status: "not_found" };

  const slots = await db
    .select({
      position: pilotSessionPuzzles.position,
      puzzleId: pilotSessionPuzzles.puzzleId,
    })
    .from(pilotSessionPuzzles)
    .where(eq(pilotSessionPuzzles.sessionId, sessionId))
    .orderBy(asc(pilotSessionPuzzles.position));
  const answered = await db
    .select({
      puzzleId: pilotResponses.puzzleId,
      isCorrect: pilotResponses.isCorrect,
    })
    .from(pilotResponses)
    .where(eq(pilotResponses.sessionId, sessionId));
  const done = new Set(answered.map((a) => a.puzzleId));
  const next = slots.find((slot) => !done.has(slot.puzzleId));

  if (!next) {
    return {
      status: "finished",
      total: slots.length,
      correct: answered.filter((a) => a.isCorrect).length,
    };
  }

  // Public columns only: the answer key never leaves the database here.
  const [puzzle] = await db
    .select({
      id: puzzles.id,
      roundType: puzzles.roundType,
      prompt: puzzles.prompt,
      options: puzzles.options,
      assets: puzzles.assets,
    })
    .from(puzzles)
    .where(eq(puzzles.id, next.puzzleId));
  if (!puzzle) return { status: "not_found" };
  return {
    status: "playing",
    total: slots.length,
    position: next.position,
    puzzle: {
      id: puzzle.id,
      roundType: puzzle.roundType,
      prompt: puzzle.prompt,
      options: puzzle.options.map((o) => ({ key: o.key, label: o.label })),
      assets: parseAssets(puzzle.roundType, puzzle.assets),
    },
  };
}

export type AnswerResult =
  | "recorded"
  | "already_answered"
  | "not_in_session"
  | "invalid_choice"
  | "not_found";

/** Stores one answer. Correctness is computed here and not returned. */
export async function recordPilotAnswer(
  db: Database,
  input: { sessionId: string; puzzleId: string; choice: string; ms: number },
): Promise<AnswerResult> {
  return db.transaction(async (tx) => {
    const [session] = await tx
      .select({ id: pilotSessions.id })
      .from(pilotSessions)
      .where(eq(pilotSessions.id, input.sessionId));
    if (!session) return "not_found";

    const [target] = await tx
      .select({ answerKey: puzzles.answerKey, options: puzzles.options })
      .from(pilotSessionPuzzles)
      .innerJoin(puzzles, eq(puzzles.id, pilotSessionPuzzles.puzzleId))
      .where(
        and(
          eq(pilotSessionPuzzles.sessionId, input.sessionId),
          eq(pilotSessionPuzzles.puzzleId, input.puzzleId),
        ),
      );
    if (!target) return "not_in_session";
    if (!target.options.some((o) => o.key === input.choice))
      return "invalid_choice";

    const inserted = await tx
      .insert(pilotResponses)
      .values({
        sessionId: input.sessionId,
        puzzleId: input.puzzleId,
        choice: input.choice,
        isCorrect: input.choice === target.answerKey,
        ms: Math.min(Math.max(0, Math.round(input.ms)), PILOT_MAX_MS),
      })
      .onConflictDoNothing()
      .returning({ puzzleId: pilotResponses.puzzleId });
    if (inserted.length === 0) return "already_answered";

    // Mark the session finished once every puzzle has an answer.
    const [{ total }] = (await tx
      .select({ total: count() })
      .from(pilotSessionPuzzles)
      .where(eq(pilotSessionPuzzles.sessionId, input.sessionId))) as [
      { total: number },
    ];
    const [{ answered }] = (await tx
      .select({ answered: count() })
      .from(pilotResponses)
      .where(eq(pilotResponses.sessionId, input.sessionId))) as [
      { answered: number },
    ];
    if (answered >= total) {
      await tx
        .update(pilotSessions)
        .set({ finishedAt: sql`now()` })
        .where(
          and(
            eq(pilotSessions.id, input.sessionId),
            isNull(pilotSessions.finishedAt),
          ),
        );
    }
    return "recorded";
  });
}
