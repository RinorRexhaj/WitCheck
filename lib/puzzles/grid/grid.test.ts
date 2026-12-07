import { describe, expect, it } from "vitest";

import type { GridAsset } from "../assets";
import { assetLeaks, type PuzzleCandidate } from "../candidate";
import { contrastRatio } from "@/lib/design/tokens";

import { seeds } from "../generator";

import {
  GRID_EMPTY,
  GRID_GENERATORS,
  GRID_PALETTE,
  GRID_TEMPLATES,
  renderGridPuzzle,
  sameGrid,
  type Grid,
} from "./grid";

// Independent solvers, written separately from the generator's rule code.
const solvers: Record<string, (g: Grid) => Grid> = {
  "grid-gravity": (g) => {
    const out = g.map((row) => row.map(() => 0));
    for (let c = 0; c < g[0]!.length; c += 1) {
      let write = g.length - 1;
      for (let r = g.length - 1; r >= 0; r -= 1) {
        if (g[r]![c] !== 0) {
          out[write]![c] = g[r]![c]!;
          write -= 1;
        }
      }
    }
    return out;
  },
  "grid-mirror": (g) =>
    g.map((row) => [
      ...row.slice(0, row.length / 2),
      ...row.slice(0, row.length / 2).reverse(),
    ]),
  "grid-recolour": (g) => {
    const label = g.map((row) => row.map(() => -1));
    const sizes: number[] = [];
    g.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v !== 1 || label[r]![c] !== -1) return;
        const id = sizes.length;
        let size = 0;
        const queue = [[r, c]];
        label[r]![c] = id;
        while (queue.length) {
          const [y, x] = queue.shift()!;
          size += 1;
          for (const [ny, nx] of [
            [y! + 1, x!],
            [y! - 1, x!],
            [y!, x! + 1],
            [y!, x! - 1],
          ]) {
            if (g[ny!]?.[nx!] === 1 && label[ny!]![nx!] === -1) {
              label[ny!]![nx!] = id;
              queue.push([ny!, nx!]);
            }
          }
        }
        sizes.push(size);
      }),
    );
    const biggest = sizes.indexOf(Math.max(...sizes));
    return g.map((row, r) =>
      row.map((v, c) => (label[r]![c] === biggest ? 2 : v)),
    );
  },
  "grid-fill": (g) => {
    // A cell is enclosed if every straight path to the edge hits an outline
    // and it cannot reach the edge through empty cells (checked by repeated relaxation).
    const rows = g.length;
    const cols = g[0]!.length;
    const reach = g.map((row, r) =>
      row.map(
        (v, c) =>
          v === 0 && (r === 0 || c === 0 || r === rows - 1 || c === cols - 1),
      ),
    );
    for (let changed = true; changed;) {
      changed = false;
      for (let r = 0; r < rows; r += 1)
        for (let c = 0; c < cols; c += 1) {
          if (reach[r]![c] || g[r]![c] !== 0) continue;
          if (
            [
              reach[r - 1]?.[c],
              reach[r + 1]?.[c],
              reach[r]![c - 1],
              reach[r]![c + 1],
            ].some(Boolean)
          ) {
            reach[r]![c] = true;
            changed = true;
          }
        }
    }
    return g.map((row, r) =>
      row.map((v, c) => (v === 0 && !reach[r]![c] ? 4 : v)),
    );
  },
  "grid-connect": (g) => {
    const out = g.map((row) => [...row]);
    const byColour = new Map<number, [number, number][]>();
    g.forEach((row, r) =>
      row.forEach(
        (v, c) => v && byColour.set(v, [...(byColour.get(v) ?? []), [r, c]]),
      ),
    );
    for (const [colour, dots] of byColour) {
      const [first, second] = dots;
      if (!first || !second) continue;
      const [r1, c1] = first;
      const [r2, c2] = second;
      for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r += 1)
        for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c += 1)
          out[r]![c] = colour;
    }
    return out;
  },
};

const SEEDS = seeds(1, 120);

describe.each(
  GRID_GENERATORS.map((g, i) => [g.name, g, GRID_TEMPLATES[i]!] as const),
)("%s", (_name, generator, template) => {
  const candidates: PuzzleCandidate[] = SEEDS.map((seed) =>
    generator.generate(seed),
  );
  const asset = (c: PuzzleCandidate) => c.assets as GridAsset;

  it("matches the independent solver on the test grid and every example", () => {
    for (const c of candidates) {
      const a = asset(c);
      expect(
        sameGrid(a.optionGrids[c.answerKey]!, solvers[template.name]!(a.test)),
        c.id,
      ).toBe(true);
      for (const example of a.examples) {
        expect(
          sameGrid(example.output, solvers[template.name]!(example.input)),
          c.id,
        ).toBe(true);
      }
    }
  });

  it("has three different options and examples that rule out each wrong rule", () => {
    for (const c of candidates) {
      const a = asset(c);
      const grids = ["A", "B", "C"].map((k) => a.optionGrids[k]!);
      expect(
        sameGrid(grids[0]!, grids[1]!) ||
          sameGrid(grids[1]!, grids[2]!) ||
          sameGrid(grids[0]!, grids[2]!),
      ).toBe(false);
      for (const distractor of template.distractors) {
        expect(
          a.examples.some((e) => !sameGrid(distractor(e.input), e.output)),
          c.id,
        ).toBe(true);
      }
      expect(assetLeaks(c)).toEqual([]);
    }
  });

  it("spreads answers over A, B and C and is deterministic", () => {
    expect(new Set(candidates.map((c) => c.answerKey))).toEqual(
      new Set(["A", "B", "C"]),
    );
    expect(generator.generate(3)).toEqual(generator.generate(3));
  });

  it("renders the examples, test and options", () => {
    const svg = renderGridPuzzle(asset(candidates[0]!));
    expect(svg).toContain("Example 1");
    expect(svg).toContain("Option C");
  });
});

describe("grid colours", () => {
  it("are all at least 3:1 against the empty cell and distinct", () => {
    const colours = Object.values(GRID_PALETTE);
    for (const colour of colours) {
      expect(contrastRatio(colour, GRID_EMPTY), colour).toBeGreaterThanOrEqual(
        3,
      );
    }
    expect(new Set(colours).size).toBe(colours.length);
  });

  it("fill empty cells explicitly, so no theme colour shows through", () => {
    const svg = renderGridPuzzle(
      GRID_GENERATORS[4]!.generate(1).assets as GridAsset,
    );
    expect(svg).not.toContain('fill="none" stroke-width="1"');
    expect(svg).toContain(`fill="${GRID_EMPTY}"`);
  });
});
