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
  ...VISUAL_GENERATORS.map((g) => ({
    generator: g.name,
    // Seed 2 of the rulers is almost the same picture as seed 1.
    seeds: g.name === "rulers" ? [1, 3] : [1, 2],
  })),
];

export function generatorByName(name: string): Generator {
  const generator = GENERATORS.find((g) => g.name === name);
  if (!generator) throw new Error(`unknown generator: ${name}`);
  return generator;
}
