import "server-only";

import { and, eq } from "drizzle-orm";

import { dailySetRounds, feedback, submissions } from "@/db/schema";
import type { Database } from "@/db/types";
import { FEEDBACK_LIMITS, type Feedback } from "@/lib/contracts/feedback";
import { ensurePlayer } from "@/lib/players";

/**
 * The puzzle behind a round this player has already answered, or null. A
 * report never names a puzzle the player hasn't seen revealed, so feedback
 * can't be used to probe the schedule.
 */
async function answeredPuzzle(
  db: Database,
  playerId: string,
  day: string,
  round: number,
): Promise<string | null> {
  const [row] = await db
    .select({ puzzleId: dailySetRounds.puzzleId })
    .from(submissions)
    .innerJoin(
      dailySetRounds,
      and(
        eq(dailySetRounds.puzzleDay, submissions.puzzleDay),
        eq(dailySetRounds.round, submissions.round),
      ),
    )
    .where(
      and(
        eq(submissions.playerId, playerId),
        eq(submissions.puzzleDay, day),
        eq(submissions.round, round),
      ),
    );
  return row?.puzzleId ?? null;
}

/**
 * Stores one piece of feedback for offline review. Nothing is read back:
 * the app role may only insert here.
 */
export async function saveFeedback(
  db: Database,
  playerId: string,
  report: Feedback,
  userAgent: string | null,
): Promise<void> {
  const puzzleId =
    report.kind === "puzzle" && report.day && report.round
      ? await answeredPuzzle(db, playerId, report.day, report.round)
      : null;
  await db.transaction(async (tx) => {
    await ensurePlayer(tx, playerId);
    await tx.insert(feedback).values({
      playerId,
      kind: report.kind,
      message: report.message,
      page: report.page,
      puzzleDay: report.day,
      round: report.round,
      puzzleId,
      // Only when the player ticked the box.
      userAgent:
        report.device && userAgent
          ? userAgent.slice(0, FEEDBACK_LIMITS.userAgent)
          : null,
    });
  });
}
