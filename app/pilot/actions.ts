"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { sharedLimiter } from "@/lib/api/http";
import { getDb } from "@/lib/db";
import { serverEnv } from "@/lib/env";
import { createPilotSession } from "@/lib/pilot";
import { PILOT_COOKIE, hasPilotAccess } from "@/lib/pilot-access";
import { getPlayerId } from "@/lib/player-server";
import { clientIp, hashIp } from "@/lib/request-ip";

export type StartState = { error: string | null };

/** Starts an anonymous playtest session and opens it. */
export async function startPilot(): Promise<StartState> {
  // proxy.ts already gates /pilot; actions are checked again here.
  if (!(await hasPilotAccess((await cookies()).get(PILOT_COOKIE)?.value)))
    return { error: "This playtest needs an invite link." };
  const playerId = await getPlayerId();
  const ip = clientIp(await headers(), serverEnv().TRUSTED_PROXY);
  const key = `pilot:start:${ip ? hashIp(ip) : (playerId ?? "anonymous")}`;
  const limit = await sharedLimiter().consume(key, 5, 60 * 60 * 1000);
  if (!limit.allowed)
    return { error: "Too many new playtests from here. Try again later." };

  const sessionId = await createPilotSession(getDb(), playerId);
  if (!sessionId) return { error: "No puzzles are ready for playtesting yet." };
  redirect(`/pilot/${sessionId}`);
}
