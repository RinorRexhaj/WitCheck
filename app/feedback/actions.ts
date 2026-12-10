"use server";

import { headers } from "next/headers";

import { handleFeedback } from "@/lib/api/feedback";
import type { FeedbackState } from "@/lib/api/feedback-state";
import { sharedLimiter } from "@/lib/api/http";
import { getDb } from "@/lib/db";
import { serverEnv } from "@/lib/env";
import { getPlayerId } from "@/lib/player-server";
import { clientIp, hashIp } from "@/lib/request-ip";

/**
 * Sends feedback for review. Server actions only accept same-origin posts;
 * the signed player cookie and per-IP limits do the rest.
 */
export async function sendFeedback(
  _previous: FeedbackState,
  form: FormData,
): Promise<FeedbackState> {
  const h = await headers();
  const ip = clientIp(h, serverEnv().TRUSTED_PROXY);
  return handleFeedback(form, {
    db: getDb(),
    playerId: await getPlayerId(),
    ipHash: ip ? hashIp(ip) : null,
    limiter: sharedLimiter(),
    now: Date.now(),
    userAgent: h.get("user-agent"),
  });
}
