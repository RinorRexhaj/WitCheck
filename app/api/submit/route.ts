import type { NextRequest } from "next/server";

import {
  playerFrom,
  rejectUnsafePost,
  sharedLimiter,
  toResponse,
} from "@/lib/api/http";
import { handleSubmit } from "@/lib/api/submit";
import { apiError } from "@/lib/contracts/api";
import { getDb } from "@/lib/db";
import { serverEnv } from "@/lib/env";
import { playerSecret } from "@/lib/player";
import { clientIp, dayIpKey, hashIp } from "@/lib/request-ip";
import { puzzleDay } from "@/lib/time";

export async function POST(request: NextRequest) {
  // JSON only and same-site only: no cross-site "simple" requests.
  const unsafe = rejectUnsafePost(request);
  if (unsafe) return unsafe;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return toResponse(apiError(400, "invalid_request"));
  }

  const env = serverEnv();
  const now = new Date();
  const ip = clientIp(request.headers, env.TRUSTED_PROXY);
  const player = await playerFrom(request);
  const result = await handleSubmit(body, {
    db: getDb(),
    now,
    playerId: player?.id ?? null,
    ipHash: ip ? hashIp(ip) : null,
    limiter: sharedLimiter(),
    limits: {
      playerPerMinute: env.RATE_LIMIT_PLAYER_PER_MINUTE,
      ipPerMinute: env.RATE_LIMIT_IP_PER_MINUTE,
    },
    // End-to-end tests against a test database may count every game
    // (COUNT_ALL_GAMES=1 with DATABASE_ENV=test); production never does.
    counting:
      process.env.COUNT_ALL_GAMES === "1" && process.env.DATABASE_ENV === "test"
        ? undefined
        : {
            issuedAt: player ? new Date(player.issuedAt) : null,
            ipKey: ip ? dayIpKey(ip, puzzleDay(now), playerSecret()) : null,
          },
  });
  return toResponse(result);
}
