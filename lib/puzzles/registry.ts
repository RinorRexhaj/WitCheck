/**
 * Puzzle generators. Each is deterministic: the same seed always gives the
 * same candidate. Generators register here and in GENERATION_PLAN.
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

export const GENERATORS: Generator[] = [];

/** Which seeds of each generator make up the candidate set. */
export const GENERATION_PLAN: { generator: string; seeds: number[] }[] = [];

export function generatorByName(name: string): Generator {
  const generator = GENERATORS.find((g) => g.name === name);
  if (!generator) throw new Error(`unknown generator: ${name}`);
  return generator;
}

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
