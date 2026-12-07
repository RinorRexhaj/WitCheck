/**
 * Keeps sessions out of the pilot report without deleting them
 * (`pnpm pilot:exclude`). Reversible with `undo`.
 */
import { inArray, sql } from "drizzle-orm";

import { pilotResponses, pilotSessions } from "./schema";
import type { Database } from "./types";

export type ExcludeResult = {
  changed: { id: string; answers: number }[];
  /** IDs given that match no session. */
  unknown: string[];
};

export async function excludeSessions(
  db: Database,
  ids: string[],
  options: { reason?: string; undo?: boolean } = {},
): Promise<ExcludeResult> {
  if (ids.length === 0) return { changed: [], unknown: [] };
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(pilotSessions)
      .set(
        options.undo
          ? { excludedAt: null, excludedReason: null }
          : {
              excludedAt: sql`now()`,
              excludedReason: options.reason ?? null,
            },
      )
      .where(inArray(pilotSessions.id, ids))
      .returning({ id: pilotSessions.id });
    const found = new Set(updated.map((row) => row.id));
    const answers = found.size
      ? await tx
          .select({
            id: pilotResponses.sessionId,
            n: sql<number>`count(*)`.mapWith(Number),
          })
          .from(pilotResponses)
          .where(inArray(pilotResponses.sessionId, [...found]))
          .groupBy(pilotResponses.sessionId)
      : [];
    return {
      changed: [...found].sort().map((id) => ({
        id,
        answers: answers.find((a) => a.id === id)?.n ?? 0,
      })),
      unknown: ids.filter((id) => !found.has(id)),
    };
  });
}
