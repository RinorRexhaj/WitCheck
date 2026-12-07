import "server-only";

import { eq } from "drizzle-orm";

import { players } from "@/db/schema";
import type { Database, DatabaseOrTransaction } from "@/db/types";

/** Creates the player row on first submit. Page views never write. */
export async function ensurePlayer(
  db: DatabaseOrTransaction,
  playerId: string,
): Promise<void> {
  await db.insert(players).values({ id: playerId }).onConflictDoNothing();
}

/** A returning player has a row, i.e. has submitted at least once. */
export async function isReturningPlayer(
  db: Database,
  playerId: string | null,
): Promise<boolean> {
  if (!playerId) return false;
  const [row] = await db
    .select({ id: players.id })
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);
  return Boolean(row);
}
