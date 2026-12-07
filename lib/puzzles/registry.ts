/**
 * Registered puzzle generators and the plan of which seeds make up the
 * candidate set (`pnpm puzzles:generate`).
 */
import { seeds, type Generator } from "./generator";
import { gearsJam, gearsLoop, gearsRow } from "./physics/gears";
import { levers } from "./physics/levers";
import { pulleys } from "./physics/pulleys";
import { shellSwaps } from "./shell/shell";

export { candidateId, seeds, type Generator } from "./generator";

export const GENERATORS: Generator[] = [
  gearsRow,
  gearsLoop,
  gearsJam,
  levers,
  pulleys,
  shellSwaps,
];

/**
 * Which seeds of each generator make up the candidate set. Seeds are fixed so
 * candidates are reproducible; add seeds to grow a category.
 */
export const GENERATION_PLAN: { generator: string; seeds: number[] }[] = [
  { generator: "gears-row", seeds: [1, 2, 3, 4, 5, 6] },
  { generator: "gears-loop", seeds: [1, 2, 3, 4, 5] },
  { generator: "gears-jam", seeds: [1, 2, 3, 4, 5] },
  { generator: "levers", seeds: [1, 2, 3, 4, 5, 6, 7] },
  { generator: "pulleys", seeds: [1, 2, 3, 4, 5] },
  { generator: "swaps", seeds: seeds(1, 20) },
];

export function generatorByName(name: string): Generator {
  const generator = GENERATORS.find((g) => g.name === name);
  if (!generator) throw new Error(`unknown generator: ${name}`);
  return generator;
}
