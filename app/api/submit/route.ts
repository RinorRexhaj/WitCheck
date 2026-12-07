import type { NextRequest } from "next/server";

import { playerIdFrom, sharedLimiter, toResponse } from "@/lib/api/http";
import { handleSubmit } from "@/lib/api/submit";
import { apiError } from "@/lib/contracts/api";
import { getDb } from "@/lib/db";
import { serverEnv } from "@/lib/env";
import { clientIp, hashIp } from "@/lib/request-ip";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return toResponse(apiError(400, "invalid_request"));
  }

  const env = serverEnv();
  const ip = clientIp(request.headers, env.TRUSTED_PROXY);
  const result = await handleSubmit(body, {
    db: getDb(),
    now: new Date(),
    playerId: playerIdFrom(request),
    ipHash: ip ? hashIp(ip) : null,
    limiter: sharedLimiter(),
    limits: {
      playerPerMinute: env.RATE_LIMIT_PLAYER_PER_MINUTE,
      ipPerMinute: env.RATE_LIMIT_IP_PER_MINUTE,
    },
  });
  return toResponse(result);
}
