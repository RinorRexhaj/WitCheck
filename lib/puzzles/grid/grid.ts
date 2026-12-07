/**
 * Grid-rule puzzles (PUZZLES.md, round 4): 2–3 worked examples turn an input
 * grid into an output grid by one rule; the player picks the output for a
 * test grid from three candidates. The two wrong candidates come from
 * plausible wrong rules, and every wrong rule is contradicted by at least one
 * example, so the examples alone single out the answer (rule 8).
 */
import type { GridAsset } from "../assets";
import { parseCandidate } from "../candidate";
import { candidateId, type Generator } from "../generator";
import { shuffleOptions } from "../options";
import { Rng } from "../random";
import { label, n, svgDocument } from "../svg";

export type Grid = number[][];

export type GridTemplate = {
  name: string;
  description: string;
  makeInput(rng: Rng): Grid;
  rule(grid: Grid): Grid;
  /** Plausible wrong rules. */
  distractors: ((grid: Grid) => Grid)[];
  answerRule: string;
};

export const empty = (rows: number, cols: number): Grid =>
  Array.from({ length: rows }, () => Array<number>(cols).fill(0));

export const clone = (grid: Grid): Grid => grid.map((row) => [...row]);

export const sameGrid = (a: Grid, b: Grid): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

const at = (grid: Grid, r: number, c: number): number => grid[r]?.[c] ?? 0;

// ---------- Gravity: coloured cells fall to the bottom of their column ----------

function fall(grid: Grid, direction: "down" | "up" | "left"): Grid {
  const rows = grid.length;
  const cols = grid[0]!.length;
  const out = empty(rows, cols);
  if (direction === "left") {
    grid.forEach((row, r) =>
      row.filter((v) => v !== 0).forEach((v, i) => (out[r]![i] = v)),
    );
    return out;
  }
  for (let c = 0; c < cols; c += 1) {
    const column = grid.map((row) => row[c]!).filter((v) => v !== 0);
    column.forEach((v, i) => {
      const r = direction === "down" ? rows - column.length + i : i;
      out[r]![c] = v;
    });
  }
  return out;
}

const gravity: GridTemplate = {
  name: "grid-gravity",
  description: "gravity",
  makeInput(rng) {
    const size = rng.int(4, 6);
    const grid = empty(size, size);
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (rng.next() < 0.3) grid[r]![c] = rng.int(1, 3);
      }
    }
    return grid;
  },
  rule: (grid) => fall(grid, "down"),
  distractors: [(grid) => fall(grid, "up"), (grid) => fall(grid, "left")],
  answerRule:
    "Every coloured cell falls straight down its column until it rests on the bottom or on another cell; the order within each column is kept.",
};

// ---------- Mirror: the right half mirrors the left half ----------

const mirror: GridTemplate = {
  name: "grid-mirror",
  description: "mirror completion",
  makeInput(rng) {
    const rows = rng.int(4, 5);
    const half = 3;
    const grid = empty(rows, half * 2);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < half; c += 1) {
        if (rng.next() < 0.45) grid[r]![c] = rng.int(1, 4);
      }
    }
    return grid;
  },
  rule(grid) {
    const out = clone(grid);
    const cols = grid[0]!.length;
    grid.forEach((row, r) =>
      row.slice(0, cols / 2).forEach((v, c) => (out[r]![cols - 1 - c] = v)),
    );
    return out;
  },
  distractors: [
    // Copy the left half to the right without mirroring.
    (grid) => {
      const out = clone(grid);
      const half = grid[0]!.length / 2;
      grid.forEach((row, r) =>
        row.slice(0, half).forEach((v, c) => (out[r]![half + c] = v)),
      );
      return out;
    },
    // Mirror top-to-bottom into the right half instead.
    (grid) => {
      const out = clone(grid);
      const half = grid[0]!.length / 2;
      const rows = grid.length;
      grid.forEach((row, r) =>
        row
          .slice(0, half)
          .forEach((v, c) => (out[rows - 1 - r]![half + c] = v)),
      );
      return out;
    },
  ],
  answerRule:
    "The right half becomes a mirror image of the left half, as if a mirror stood on the middle line.",
};

// ---------- Recolour the largest shape ----------

function shapes(grid: Grid, colour: number): [number, number][][] {
  const seen = new Set<string>();
  const result: [number, number][][] = [];
  grid.forEach((row, r) =>
    row.forEach((v, c) => {
      if (v !== colour || seen.has(`${r},${c}`)) return;
      const shape: [number, number][] = [];
      const stack: [number, number][] = [[r, c]];
      seen.add(`${r},${c}`);
      while (stack.length > 0) {
        const [y, x] = stack.pop()!;
        shape.push([y, x]);
        for (const [dy, dx] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const key = `${y + dy},${x + dx}`;
          if (at(grid, y + dy, x + dx) === colour && !seen.has(key)) {
            seen.add(key);
            stack.push([y + dy, x + dx]);
          }
        }
      }
      result.push(shape);
    }),
  );
  return result;
}

const SHAPE = 1;
const HIGHLIGHT = 2;

function recolour(grid: Grid, pick: "largest" | "smallest" | "all"): Grid {
  const out = clone(grid);
  const found = shapes(grid, SHAPE).sort((a, b) => b.length - a.length);
  const chosen =
    pick === "all"
      ? found
      : pick === "largest"
        ? found.slice(0, 1)
        : found.slice(-1);
  for (const shape of chosen)
    for (const [r, c] of shape) out[r]![c] = HIGHLIGHT;
  return out;
}

const recolourLargest: GridTemplate = {
  name: "grid-recolour",
  description: "recolour the largest shape",
  makeInput(rng) {
    for (;;) {
      const size = 6;
      const grid = empty(size, size);
      const sizes = rng.shuffle([2, 3, 4, 5, 6]).slice(0, 3);
      let ok = true;
      for (const target of sizes) {
        // Grow a blob from a random empty cell that does not touch other shapes.
        const free = (r: number, c: number) =>
          r >= 0 &&
          c >= 0 &&
          r < size &&
          c < size &&
          at(grid, r, c) === 0 &&
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].every(([dy, dx]) => at(grid, r + dy!, c + dx!) === 0);
        const cells: [number, number][] = [];
        let start: [number, number] | null = null;
        for (let tries = 0; tries < 50 && !start; tries += 1) {
          const r = rng.int(0, size - 1);
          const c = rng.int(0, size - 1);
          if (free(r, c)) start = [r, c];
        }
        if (!start) {
          ok = false;
          break;
        }
        cells.push(start);
        const mark = new Set([`${start[0]},${start[1]}`]);
        for (let tries = 0; cells.length < target && tries < 200; tries += 1) {
          const [y, x] = rng.pick(cells);
          const [dy, dx] = rng.pick([
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const);
          const ny = y + dy;
          const nx = x + dx;
          if (mark.has(`${ny},${nx}`)) continue;
          // Must not touch cells of other shapes (own cells are fine).
          const touchesOther = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(
            ([ay, ax]) =>
              at(grid, ny + ay!, nx + ax!) !== 0 &&
              !mark.has(`${ny + ay!},${nx + ax!}`),
          );
          if (
            ny < 0 ||
            nx < 0 ||
            ny >= size ||
            nx >= size ||
            at(grid, ny, nx) !== 0 ||
            touchesOther
          )
            continue;
          cells.push([ny, nx]);
          mark.add(`${ny},${nx}`);
        }
        if (cells.length < target) {
          ok = false;
          break;
        }
        for (const [r, c] of cells) grid[r]![c] = SHAPE;
      }
      const found = shapes(grid, SHAPE)
        .map((s) => s.length)
        .sort((a, b) => b - a);
      if (
        ok &&
        found.length === 3 &&
        found[0]! > found[1]! &&
        found[1]! > found[2]!
      )
        return grid;
    }
  },
  rule: (grid) => recolour(grid, "largest"),
  distractors: [
    (grid) => recolour(grid, "smallest"),
    (grid) => recolour(grid, "all"),
  ],
  answerRule:
    "Only the largest shape (the one with the most cells) changes colour; the others stay as they are.",
};

// ---------- Fill enclosed areas ----------

const BORDER = 3;
const FILL = 4;

function fillEnclosed(grid: Grid, mode: "inside" | "border" | "box"): Grid {
  const rows = grid.length;
  const cols = grid[0]!.length;
  // Empty cells reachable from the edge are outside; the rest are enclosed.
  const outside = new Set<string>();
  const stack: [number, number][] = [];
  for (let r = 0; r < rows; r += 1)
    for (let c = 0; c < cols; c += 1) {
      if (
        (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) &&
        at(grid, r, c) === 0
      ) {
        stack.push([r, c]);
        outside.add(`${r},${c}`);
      }
    }
  while (stack.length > 0) {
    const [y, x] = stack.pop()!;
    for (const [dy, dx] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const ny = y + dy;
      const nx = x + dx;
      if (ny < 0 || nx < 0 || ny >= rows || nx >= cols) continue;
      const key = `${ny},${nx}`;
      if (at(grid, ny, nx) === 0 && !outside.has(key)) {
        outside.add(key);
        stack.push([ny, nx]);
      }
    }
  }
  const out = clone(grid);
  for (let r = 0; r < rows; r += 1)
    for (let c = 0; c < cols; c += 1) {
      const enclosed = at(grid, r, c) === 0 && !outside.has(`${r},${c}`);
      if (mode === "inside" && enclosed) out[r]![c] = FILL;
      if (mode === "border" && at(grid, r, c) === BORDER) out[r]![c] = FILL;
      if (mode === "box" && (enclosed || at(grid, r, c) === BORDER))
        out[r]![c] = FILL;
    }
  return out;
}

const fillTemplate: GridTemplate = {
  name: "grid-fill",
  description: "fill enclosed areas",
  makeInput(rng) {
    for (;;) {
      const size = 7;
      const grid = empty(size, size);
      const count = rng.int(1, 2);
      let ok = true;
      for (let i = 0; i < count && ok; i += 1) {
        const h = rng.int(3, 4);
        const w = rng.int(3, 4);
        const top = rng.int(0, size - h);
        const left = rng.int(0, size - w);
        // Keep a one-cell gap from existing outlines.
        for (let r = top - 1; r <= top + h; r += 1)
          for (let c = left - 1; c <= left + w; c += 1) {
            if (at(grid, r, c) !== 0) ok = false;
          }
        if (!ok) break;
        for (let r = top; r < top + h; r += 1)
          for (let c = left; c < left + w; c += 1) {
            if (
              r === top ||
              r === top + h - 1 ||
              c === left ||
              c === left + w - 1
            )
              grid[r]![c] = BORDER;
          }
      }
      // A few loose cells that enclose nothing.
      for (let k = 0; k < 2; k += 1) {
        const r = rng.int(0, size - 1);
        const c = rng.int(0, size - 1);
        if (
          at(grid, r, c) === 0 &&
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].every(([dy, dx]) => at(grid, r + dy!, c + dx!) === 0)
        ) {
          grid[r]![c] = BORDER;
        }
      }
      if (ok) return grid;
    }
  },
  rule: (grid) => fillEnclosed(grid, "inside"),
  distractors: [
    (grid) => fillEnclosed(grid, "border"),
    (grid) => fillEnclosed(grid, "box"),
  ],
  answerRule:
    "Empty cells completely enclosed by an outline are filled in; the outlines and everything outside stay the same.",
};

// ---------- Connect matching dots in a row or column ----------

function connect(
  grid: Grid,
  mode: "between" | "rows-only" | "full-line",
): Grid {
  const out = clone(grid);
  const cells: [number, number, number][] = [];
  grid.forEach((row, r) =>
    row.forEach((v, c) => v !== 0 && cells.push([r, c, v])),
  );
  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      const [r1, c1, v1] = cells[i]!;
      const [r2, c2, v2] = cells[j]!;
      if (v1 !== v2) continue;
      if (r1 === r2) {
        const [from, to] =
          mode === "full-line"
            ? [0, grid[0]!.length - 1]
            : [Math.min(c1, c2), Math.max(c1, c2)];
        for (let c = from; c <= to; c += 1)
          if (out[r1]![c] === 0) out[r1]![c] = v1;
      } else if (c1 === c2 && mode !== "rows-only") {
        const [from, to] =
          mode === "full-line"
            ? [0, grid.length - 1]
            : [Math.min(r1, r2), Math.max(r1, r2)];
        for (let r = from; r <= to; r += 1)
          if (out[r]![c1] === 0) out[r]![c1] = v1;
      }
    }
  }
  return out;
}

const connectTemplate: GridTemplate = {
  name: "grid-connect",
  description: "connect matching dots",
  makeInput(rng) {
    for (;;) {
      const size = 6;
      const grid = empty(size, size);
      const usedRows = new Set<number>();
      const usedCols = new Set<number>();
      const pairs = rng.int(2, 3);
      const colours = rng.shuffle([5, 6, 7, 8]).slice(0, pairs);
      let vertical = 0;
      for (const colour of colours) {
        const horizontal = rng.next() < 0.5;
        if (!horizontal) vertical += 1;
        const line = rng.int(0, size - 1);
        if ((horizontal ? usedRows : usedCols).has(line)) continue;
        const a = rng.int(0, size - 3);
        const b = rng.int(a + 2, size - 1);
        const [p1, p2] = horizontal
          ? [
              [line, a],
              [line, b],
            ]
          : [
              [a, line],
              [b, line],
            ];
        if (
          at(grid, p1![0]!, p1![1]!) !== 0 ||
          at(grid, p2![0]!, p2![1]!) !== 0
        )
          continue;
        grid[p1![0]!]![p1![1]!] = colour;
        grid[p2![0]!]![p2![1]!] = colour;
        (horizontal ? usedRows : usedCols).add(line);
      }
      const placed = grid.flat().filter((v) => v !== 0).length;
      // Lines must not cross, so each output cell has one colour.
      const out = connect(grid, "between");
      const crossings = out.flat().filter((v) => v !== 0).length;
      const expected = colours.length;
      if (
        placed === expected * 2 &&
        vertical > 0 &&
        crossings === countConnected(grid)
      )
        return grid;
    }
  },
  rule: (grid) => connect(grid, "between"),
  distractors: [
    (grid) => connect(grid, "rows-only"),
    (grid) => connect(grid, "full-line"),
  ],
  answerRule:
    "Each pair of same-coloured dots in a row or column is joined by a line of that colour, from one dot to the other.",
};

/** Number of cells a non-crossing set of segments should cover. */
function countConnected(grid: Grid): number {
  let total = 0;
  const cells: [number, number, number][] = [];
  grid.forEach((row, r) =>
    row.forEach((v, c) => v !== 0 && cells.push([r, c, v])),
  );
  for (let i = 0; i < cells.length; i += 1)
    for (let j = i + 1; j < cells.length; j += 1) {
      const [r1, c1, v1] = cells[i]!;
      const [r2, c2, v2] = cells[j]!;
      if (v1 === v2 && (r1 === r2 || c1 === c2))
        total += Math.abs(r1 - r2) + Math.abs(c1 - c2) + 1;
    }
  return total;
}

export const GRID_TEMPLATES: GridTemplate[] = [
  gravity,
  mirror,
  recolourLargest,
  fillTemplate,
  connectTemplate,
];

// ---------- Rendering ----------

/**
 * Cell colours. Grids always render on a white card (in both themes, and in
 * the model's image), so players and models see the same picture. Every
 * colour is at least 3:1 against the empty cell (WCAG non-text contrast)
 * and colours used together in one template are clearly distinct; the first
 * four are Okabe–Ito colours.
 */
export const GRID_EMPTY = "#ffffff";
export const GRID_LINE = "#8a8a8a";
export const GRID_PALETTE: Record<number, string> = {
  1: "#0072b2", // blue
  2: "#d55e00", // vermillion
  3: "#009e73", // green
  4: "#cc79a7", // pink
  5: "#7b3294", // purple
  6: "#8c6d00", // olive
  7: "#000000", // black
  8: "#666666", // grey
  9: "#595959", // dark grey (unused)
};

const CELL = 18;

export function gridSvg(grid: Grid, x: number, y: number): string {
  const parts: string[] = [];
  grid.forEach((row, r) =>
    row.forEach((v, c) => {
      const fill = v === 0 ? GRID_EMPTY : GRID_PALETTE[v];
      parts.push(
        `<rect x="${n(x + c * CELL)}" y="${n(y + r * CELL)}" width="${CELL}" height="${CELL}" fill="${fill}" stroke="${GRID_LINE}" stroke-width="1"/>`,
      );
    }),
  );
  return parts.join("");
}

/** One grid as a small standalone SVG (for the player view). */
export function gridDocument(grid: Grid, title: string): string {
  return svgDocument(
    grid[0]!.length * CELL,
    grid.length * CELL,
    title,
    gridSvg(grid, 0, 0),
  );
}

/** Model input: examples, the test grid, and the three candidate outputs. */
export function renderGridPuzzle(asset: GridAsset): string {
  const width = (g: Grid) => g[0]!.length * CELL;
  const height = (g: Grid) => g.length * CELL;
  const parts: string[] = [];
  let y = 30;
  const rowGap = 34;
  asset.examples.forEach((example, i) => {
    parts.push(
      label(10, y - 14, `Example ${i + 1}`, 13, 700).replace(
        'text-anchor="middle"',
        'text-anchor="start"',
      ),
    );
    parts.push(gridSvg(example.input, 10, y));
    const ax = 10 + width(example.input) + 14;
    const ay = y + height(example.input) / 2;
    parts.push(
      `<path d="M${ax},${ay} h22 m-7,-6 l7,6 l-7,6" stroke-width="2"/>`,
    );
    parts.push(gridSvg(example.output, ax + 34, y));
    y += Math.max(height(example.input), height(example.output)) + rowGap;
  });
  parts.push(
    label(10, y - 14, "Test", 13, 700).replace(
      'text-anchor="middle"',
      'text-anchor="start"',
    ),
  );
  parts.push(gridSvg(asset.test, 10, y));
  const ax = 10 + width(asset.test) + 14;
  const ay = y + height(asset.test) / 2;
  parts.push(`<path d="M${ax},${ay} h22 m-7,-6 l7,6 l-7,6" stroke-width="2"/>`);
  parts.push(label(ax + 46, ay, "?", 22, 700));
  y += height(asset.test) + rowGap + 6;
  let x = 10;
  for (const key of ["A", "B", "C"]) {
    const grid = asset.optionGrids[key]!;
    parts.push(label(x + width(grid) / 2, y - 14, `Option ${key}`, 13, 700));
    parts.push(gridSvg(grid, x, y));
    x += width(grid) + 30;
  }
  y += height(asset.optionGrids.A!) + 16;
  const totalWidth = Math.max(x, 10 + 2 * 7 * CELL + 60);
  return svgDocument(
    totalWidth,
    y,
    "A grid puzzle: worked examples, a test grid and three candidate answers.",
    parts.join(""),
  );
}

// ---------- Generator ----------

function gridGenerator(template: GridTemplate): Generator {
  return {
    name: template.name.replace(/^grid-/, ""),
    version: 1,
    roundType: "grid_rule",
    generate(seed) {
      const rng = new Rng(seed * 8191 + template.name.length * 131);
      for (let attempt = 0; attempt < 500; attempt += 1) {
        const exampleCount = rng.int(2, 3);
        const inputs = Array.from({ length: exampleCount }, () =>
          template.makeInput(rng),
        );
        const examples = inputs.map((input) => ({
          input,
          output: template.rule(input),
        }));
        const test = template.makeInput(rng);
        const correct = template.rule(test);
        const wrong = template.distractors.slice(0, 2).map((d) => d(test));
        const all = [correct, ...wrong];
        const distinct = all.every((g, i) =>
          all.every((h, j) => i === j || !sameGrid(g, h)),
        );
        const changes =
          !sameGrid(test, correct) &&
          examples.every((e) => !sameGrid(e.input, e.output));
        // Each wrong rule must disagree with at least one worked example.
        const ruledOut = template.distractors
          .slice(0, 2)
          .every((d) => examples.some((e) => !sameGrid(d(e.input), e.output)));
        if (!distinct || !changes || !ruledOut) continue;

        const { options, answerKey } = shuffleOptions(rng, "correct", [
          "wrong-1",
          "wrong-2",
        ]);
        const byLabel: Record<string, Grid> = {
          correct,
          "wrong-1": wrong[0]!,
          "wrong-2": wrong[1]!,
        };
        const optionGrids: Record<string, Grid> = {};
        for (const option of options)
          optionGrids[option.key] = byLabel[option.label]!;
        const asset: GridAsset = { kind: "grids", examples, test, optionGrids };
        return parseCandidate({
          id: candidateId(
            "grid_rule",
            template.name.replace(/^grid-/, ""),
            seed,
          ),
          roundType: "grid_rule",
          prompt:
            "Each example turns the left grid into the right grid by the same rule. Which option does the test grid become?",
          options: options.map((option) => ({
            key: option.key,
            label: `Option ${option.key}`,
          })),
          answerKey,
          answerRule: template.answerRule,
          assets: asset,
          generator: {
            name: template.name.replace(/^grid-/, ""),
            version: 1,
            seed,
            params: { template: template.name },
          },
          sourceNote:
            "Generated (WitCheck grid generator). Templates inspired by ARC Prize tasks.",
          review: "pending",
        });
      }
      throw new Error(
        `could not build a ${template.name} puzzle for seed ${seed}`,
      );
    },
  };
}

export const GRID_GENERATORS: Generator[] = GRID_TEMPLATES.map(gridGenerator);
