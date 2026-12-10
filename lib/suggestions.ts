import "server-only";

import { puzzleSubmissions } from "@/db/schema";
import type { Database } from "@/db/types";
import type { Suggestion } from "@/lib/contracts/suggest";
import { ensurePlayer } from "@/lib/players";

/**
 * Stores a player's suggestion for offline review. Nothing is read back: the
 * app role may only insert here, since suggestions hold answers.
 */
export async function saveSuggestion(
  db: Database,
  playerId: string,
  suggestion: Suggestion,
): Promise<void> {
  await db.transaction(async (tx) => {
    await ensurePlayer(tx, playerId);
    await tx.insert(puzzleSubmissions).values({
      playerId,
      kind: suggestion.kind,
      prompt: suggestion.prompt,
      options: [suggestion.optionA, suggestion.optionB, suggestion.optionC],
      answerKey: suggestion.answer,
      explanation: suggestion.explanation,
      sourceNote: suggestion.source,
      creditName: suggestion.credit,
    });
  });
}
