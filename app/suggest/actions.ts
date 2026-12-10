"use server";

import { headers } from "next/headers";

import { sharedLimiter } from "@/lib/api/http";
import { handleSuggestion, type SuggestState } from "@/lib/api/suggest";
import { getDb } from "@/lib/db";
import { serverEnv } from "@/lib/env";
import { getPlayerId } from "@/lib/player-server";
import { clientIp, hashIp } from "@/lib/request-ip";

/**
 * Sends a puzzle idea for review. Server actions only accept same-origin
 * posts; the signed player cookie and per-IP limits do the rest.
 */
export async function suggestPuzzle(
  _previous: SuggestState,
  form: FormData,
): Promise<SuggestState> {
  const ip = clientIp(await headers(), serverEnv().TRUSTED_PROXY);
  return handleSuggestion(form, {
    db: getDb(),
    playerId: await getPlayerId(),
    ipHash: ip ? hashIp(ip) : null,
    limiter: sharedLimiter(),
    now: Date.now(),
  });
}
