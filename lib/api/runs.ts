import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import {
  dailySetRounds,
  dailySets,
  modelRuns,
  models,
  submissions,
} from "@/db/schema";
import type { Database } from "@/db/types";
import {
  apiError,
  runsQuerySchema,
  type ApiResult,
  type RunsResponse,
} from "@/lib/contracts/api";

export type RunsDeps = { db: Database; playerId: string | null };

/**
 * The boss's raw runs for one puzzle, only after this player has submitted
 * the round that holds it (CLAUDE.md rule 1). Unknown puzzles and puzzles
 * the player has not answered both return 403, so the endpoint does not
 * reveal which puzzles exist.
 */
export async function handleRuns(
  query: unknown,
  deps: RunsDeps,
): Promise<ApiResult<RunsResponse>> {
  const parsed = runsQuerySchema.safeParse(query);
  if (!parsed.success) return apiError(400, "invalid_request");
  const puzzleId = parsed.data.puzzle;
  if (!deps.playerId) return apiError(403, "forbidden");

  const [access] = await deps.db
    .select({ bossModelId: dailySets.bossModelId })
    .from(submissions)
    .innerJoin(
      dailySetRounds,
      and(
        eq(dailySetRounds.puzzleDay, submissions.puzzleDay),
        eq(dailySetRounds.round, submissions.round),
      ),
    )
    .innerJoin(dailySets, eq(dailySets.puzzleDay, dailySetRounds.puzzleDay))
    .where(
      and(
        eq(submissions.playerId, deps.playerId),
        eq(dailySetRounds.puzzleId, puzzleId),
      ),
    )
    // A tester can meet a reused puzzle twice: show the latest day's boss.
    .orderBy(desc(dailySetRounds.puzzleDay))
    .limit(1);
  if (!access) return apiError(403, "forbidden");

  const [model] = await deps.db
    .select({
      modelId: models.modelId,
      provider: models.provider,
      displayName: models.displayName,
    })
    .from(models)
    .where(eq(models.modelId, access.bossModelId));
  if (!model) return apiError(403, "forbidden");

  const runs = await deps.db
    .select({
      runIndex: modelRuns.runIndex,
      rawResponse: modelRuns.rawResponse,
      parsedAnswer: modelRuns.parsedAnswer,
      parseStatus: modelRuns.parseStatus,
      source: modelRuns.source,
      modelIdVerified: modelRuns.modelIdVerified,
      isCorrect: modelRuns.isCorrect,
      settings: modelRuns.settings,
      runAt: modelRuns.runAt,
    })
    .from(modelRuns)
    .where(
      and(
        eq(modelRuns.puzzleId, puzzleId),
        eq(modelRuns.modelId, model.modelId),
      ),
    )
    .orderBy(asc(modelRuns.runIndex), asc(modelRuns.runAt));

  return {
    status: 200,
    body: {
      puzzleId,
      model,
      runs: runs.map((run) => ({ ...run, runAt: run.runAt.toISOString() })),
    },
  };
}
