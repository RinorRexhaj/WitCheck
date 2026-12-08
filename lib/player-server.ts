import "server-only";

import { cookies } from "next/headers";

import {
  PLAYER_COOKIE,
  playerSecret,
  readPlayer,
  type PlayerIdentity,
} from "@/lib/player";

/** The current request's verified player (signed cookie from proxy.ts). */
export async function getPlayer(): Promise<PlayerIdentity | null> {
  const value = (await cookies()).get(PLAYER_COOKIE)?.value;
  return readPlayer(value, playerSecret());
}

/** The current request's anonymous player ID, if its cookie is valid. */
export async function getPlayerId(): Promise<string | null> {
  return (await getPlayer())?.id ?? null;
}
