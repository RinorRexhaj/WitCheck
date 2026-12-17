/**
 * The visual puzzles: 107 different types, each with its own seeded generator
 * (DECISIONS.md, 2026-12-16 and 2026-12-17).
 */
import type { Generator } from "../generator";
import * as compare from "./compare";
import * as figures from "./figures";
import * as layers from "./layers";
import * as scenes from "./scenes";
import * as solids from "./solids";
import * as trace from "./trace";
import * as twists from "./twists";

export const VISUAL_GENERATORS: Generator[] = [
  ...Object.values(trace),
  ...Object.values(layers),
  ...Object.values(compare),
  ...Object.values(solids),
  ...Object.values(scenes),
  ...Object.values(figures),
  ...Object.values(twists),
];
