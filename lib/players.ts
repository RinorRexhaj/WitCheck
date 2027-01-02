import "server-only";

import { players } from "@/db/schema";
import type { DatabaseOrTransaction } from "@/db/types";

/** Creates the player row on first submit. Page views never write. */
export async function ensurePlayer(
  db: DatabaseOrTransaction,
  playerId: string,
): Promise<void> {
  await db.insert(players).values({ id: playerId }).onConflictDoNothing();
}
