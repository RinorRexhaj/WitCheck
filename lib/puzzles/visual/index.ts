/**
 * The visual puzzles: 50 ideas from the research banks, each with its own
 * seeded generator (DECISIONS.md, 2026-12-16).
 */
import type { Generator } from "../generator";
import * as compare from "./compare";
import * as layers from "./layers";
import * as solids from "./solids";
import * as trace from "./trace";

export const VISUAL_GENERATORS: Generator[] = [
  ...Object.values(trace),
  ...Object.values(layers),
  ...Object.values(compare),
  ...Object.values(solids),
];
