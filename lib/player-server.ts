import "server-only";

import { cookies } from "next/headers";

import { PLAYER_COOKIE, isPlayerId } from "@/lib/player";

/** The current request's anonymous player ID (set by proxy.ts), if valid. */
export async function getPlayerId(): Promise<string | null> {
  const value = (await cookies()).get(PLAYER_COOKIE)?.value;
  return isPlayerId(value) ? value : null;
}
