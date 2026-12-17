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
 * Extra versions of the visual types Haiku 5.5 got wrong, and of the new types
 * built on the same tricks (visual/twists.ts).
 */
const MORE_VISUAL: Record<string, number[]> = {
  "way-back": seeds(2, 21),
  vines: seeds(2, 21),
  biscuits: seeds(2, 21),
  // The seeds left out show the same half as an earlier one.
  apple: [
    2, 3, 4, 5, 6, 7, 9, 11, 12, 13, 14, 17, 20, 23, 25, 27, 32, 33, 35, 38,
  ],
  "complete-square": seeds(2, 11),
  stamp: seeds(2, 8),
  "turn-over": seeds(2, 8),
  roadside: seeds(2, 8),
  lake: seeds(2, 8),
  "turned-tray": seeds(2, 8),
  whirls: seeds(2, 8),
  socket: seeds(2, 8),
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
  // One puzzle of each type, and more of those Haiku 5.5 finds hard.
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
