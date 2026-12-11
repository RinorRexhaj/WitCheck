import type { NextRequest } from "next/server";

import {
  playerFrom,
  rejectUnsafePost,
  sharedLimiter,
  toResponse,
} from "@/lib/api/http";
import { handleShareEvent } from "@/lib/api/share-event";
import { apiError } from "@/lib/contracts/api";
import { getDb } from "@/lib/db";
import { serverEnv } from "@/lib/env";
import { clientIp, hashIp } from "@/lib/request-ip";
import { puzzleDay } from "@/lib/time";

/** Counts a share in the background (lib/share-report.ts); answers 204. */
export async function POST(request: NextRequest) {
  const unsafe = rejectUnsafePost(request);
  if (unsafe) return unsafe;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return toResponse(apiError(400, "invalid_request"));
  }
  const now = new Date();
  const ip = clientIp(request.headers, serverEnv().TRUSTED_PROXY);
  const result = await handleShareEvent(body, {
    db: getDb(),
    day: puzzleDay(now),
    now: now.getTime(),
    ipHash: ip ? hashIp(ip) : null,
    playerId: (await playerFrom(request))?.id ?? null,
    limiter: sharedLimiter(),
  });
  return result.status === 204
    ? new Response(null, { status: 204 })
    : toResponse(result);
}
