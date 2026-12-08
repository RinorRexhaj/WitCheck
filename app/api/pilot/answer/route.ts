import type { NextRequest } from "next/server";
import { z } from "zod";

import { rejectUnsafePost, sharedLimiter, toResponse } from "@/lib/api/http";
import { apiError } from "@/lib/contracts/api";
import { getDb } from "@/lib/db";
import { serverEnv } from "@/lib/env";
import { recordPilotAnswer } from "@/lib/pilot";
import { PILOT_COOKIE, hasPilotAccess } from "@/lib/pilot-access";
import { clientIp, hashIp } from "@/lib/request-ip";

const bodySchema = z.strictObject({
  session: z.uuid(),
  puzzle: z.uuid(),
  choice: z.string().regex(/^[A-Z]$/),
  ms: z.number().finite().min(0),
});

/** Stores a playtest answer. Never says whether it was right. */
export async function POST(request: NextRequest) {
  if (!(await hasPilotAccess(request.cookies.get(PILOT_COOKIE)?.value)))
    return toResponse(apiError(404, "not_found"));
  const unsafe = rejectUnsafePost(request);
  if (unsafe) return unsafe;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return toResponse(apiError(400, "invalid_request"));
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return toResponse(apiError(400, "invalid_request"));

  const ip = clientIp(request.headers, serverEnv().TRUSTED_PROXY);
  for (const key of [
    `pilot:session:${parsed.data.session}`,
    ip ? `pilot:ip:${hashIp(ip)}` : null,
  ]) {
    if (!key) continue;
    const limit = await sharedLimiter().consume(key, 30, 60_000);
    if (!limit.allowed) return toResponse(apiError(429, "rate_limited"));
  }

  const result = await recordPilotAnswer(getDb(), {
    sessionId: parsed.data.session,
    puzzleId: parsed.data.puzzle,
    choice: parsed.data.choice,
    ms: parsed.data.ms,
  });
  switch (result) {
    case "recorded":
      return toResponse({ status: 200, body: { saved: true } });
    case "already_answered":
      return toResponse(apiError(409, "already_answered"));
    case "invalid_choice":
      return toResponse(apiError(400, "invalid_choice"));
    case "not_in_session":
    case "not_found":
      return toResponse(apiError(403, "forbidden"));
  }
}
