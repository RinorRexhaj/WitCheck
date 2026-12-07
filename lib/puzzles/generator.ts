/**
 * The generator contract and ID helpers. Kept apart from the registry so
 * generator modules can import it without a circular import.
 */
import type { RoundType } from "@/lib/game";

import type { PuzzleCandidate } from "./candidate";

export type Generator = {
  /** Stable name used in candidate IDs and provenance, e.g. "gears-row". */
  name: string;
  /** Bump when the output for a given seed changes. */
  version: number;
  roundType: RoundType;
  generate(seed: number): PuzzleCandidate;
};

/** `seeds(1, 10)` → [1, …, 10]. */
export function seeds(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

/** Candidate ID: `<round-type>-<generator>-<seed>`, e.g. `physics-gears-row-0007`. */
export function candidateId(
  roundType: RoundType,
  generator: string,
  seed: number,
): string {
  return `${roundType.replaceAll("_", "-")}-${generator}-${String(seed).padStart(4, "0")}`;
}
