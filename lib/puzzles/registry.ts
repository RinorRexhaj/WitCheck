/**
 * Registered puzzle generators and the plan of which seeds make up the
 * candidate set (`pnpm puzzles:generate`).
 */
import { seeds, type Generator } from "./generator";
import { gearsJam, gearsLoop, gearsRow } from "./physics/gears";
import { levers } from "./physics/levers";
import { pulleys } from "./physics/pulleys";
import { GRID_GENERATORS } from "./grid/grid";
import { shellSwaps } from "./shell/shell";
import { VISUAL_GENERATORS } from "./visual";

export { candidateId, seeds, type Generator } from "./generator";

export const GENERATORS: Generator[] = [
  gearsRow,
  gearsLoop,
  gearsJam,
  levers,
  pulleys,
  shellSwaps,
  ...GRID_GENERATORS,
  ...VISUAL_GENERATORS,
];

/** Extra versions of the visual types Haiku 5.5 got wrong in its first run. */
const MORE_VISUAL: Record<string, number[]> = {
  "way-back": seeds(2, 11),
  vines: seeds(2, 11),
  biscuits: seeds(2, 11),
  // Seeds 8 and 10 show the same half as an earlier one.
  apple: [2, 3, 4, 5, 6, 7, 9, 11, 12, 13],
  "complete-square": seeds(2, 11),
};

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
  { generator: "gravity", seeds: seeds(1, 4) },
  { generator: "mirror", seeds: seeds(1, 4) },
  { generator: "recolour", seeds: seeds(1, 4) },
  { generator: "fill", seeds: seeds(1, 4) },
  { generator: "connect", seeds: seeds(1, 4) },
  // One puzzle of each type, and ten more of those Haiku 5.5 got wrong.
  ...VISUAL_GENERATORS.map((g) => ({
    generator: g.name,
    seeds: [1, ...(MORE_VISUAL[g.name] ?? [])],
  })),
];

export function generatorByName(name: string): Generator {
  const generator = GENERATORS.find((g) => g.name === name);
  if (!generator) throw new Error(`unknown generator: ${name}`);
  return generator;
}
