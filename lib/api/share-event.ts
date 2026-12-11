import "server-only";

import { z } from "zod";

import { incrementCounters } from "@/db/day-result";
import type { Database } from "@/db/types";
import { apiError, type ApiResult } from "@/lib/contracts/api";
import type { RateLimiter } from "@/lib/rate-limit";
import { SHARE_KINDS } from "@/lib/share-report";
import type { PuzzleDay } from "@/lib/time";

/** Share counts per minute from one IP bucket (or one player without a proxy). */
export const SHARE_EVENTS_PER_MINUTE = 20;
const MINUTE_MS = 60_000;

const shareEventSchema = z.strictObject({ kind: z.enum(SHARE_KINDS) });

/** Counter keys for one share: all-time and per UTC day. */
export function shareCounterKeys(day: PuzzleDay, kind: string): string[] {
  return [`shares:${kind}`, `day:${day}:shares:${kind}`];
}

export type ShareEventDeps = {
  db: Database;
  day: PuzzleDay;
  now: number;
  ipHash: string | null;
  playerId: string | null;
  limiter: RateLimiter;
};

/**
 * Counts one share (native share sheet, copied text or copied link). Stores
 * no identity: only the day's and the all-time counters move.
 */
export async function handleShareEvent(
  body: unknown,
  deps: ShareEventDeps,
): Promise<ApiResult<null>> {
  const parsed = shareEventSchema.safeParse(body);
  if (!parsed.success) return apiError(400, "invalid_request");
  const who = deps.ipHash
    ? `ip:${deps.ipHash}`
    : deps.playerId
      ? `player:${deps.playerId}`
      : null;
  // Nothing to limit on means nothing to trust: don't count it.
  if (!who) return { status: 204, body: null };
  const limit = await deps.limiter.consume(
    `share:${who}`,
    SHARE_EVENTS_PER_MINUTE,
    MINUTE_MS,
    deps.now,
  );
  if (!limit.allowed) return { status: 204, body: null };
  await incrementCounters(
    deps.db,
    shareCounterKeys(deps.day, parsed.data.kind),
  );
  return { status: 204, body: null };
}
