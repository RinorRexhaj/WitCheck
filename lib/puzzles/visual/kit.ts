/**
 * Shared parts of the visual puzzle generators: the wrapper that turns a
 * drawing and its answer into a candidate, three-way options, and small
 * geometry and drawing helpers. Pictures are black, grey and white on a paper
 * card (`paper` in the SVG asset), so nothing depends on colour.
 */
import { parseCandidate, type OptionKey } from "../candidate";
import { candidateId, type Generator } from "../generator";
import { fixedOptions, shuffleOptions } from "../options";
import { Rng } from "../random";
import { label, n, svgDocument } from "../svg";
import { IDEA_SOURCES } from "./sources";

export { fixedOptions, label, n, Rng, shuffleOptions };

export type P = readonly [number, number];
export const GREY = "#9a9a9a";
export const PALE = "#d9d9d9";
export const INK = "currentColor";

export type Built = {
  prompt: string;
  choice: {
    options: { key: OptionKey; label: string }[];
    answerKey: OptionKey;
  };
  /** Why the answer is right, for this picture. */
  rule: string;
  width: number;
  height: number;
  body: string;
  /** Describes the picture without giving the answer away. */
  alt: string;
};

function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * A visual generator. `build` returns null when the random layout breaks one
 * of its own rules (too close to call, two right answers), and is tried again.
 */
export function visual(
  name: string,
  build: (rng: Rng) => Built | null,
): Generator {
  return {
    name,
    version: 1,
    roundType: "visual",
    generate(seed) {
      const rng = new Rng((hash(name) + seed * 7919) >>> 0);
      for (let attempt = 0; attempt < 3_000_000; attempt += 1) {
        const built = build(rng);
        if (!built) continue;
        return parseCandidate({
          id: candidateId("visual", name, seed),
          roundType: "visual",
          prompt: built.prompt,
          options: built.choice.options,
          answerKey: built.choice.answerKey,
          answerRule: built.rule,
          assets: {
            kind: "svg",
            svg: svgDocument(built.width, built.height, built.alt, built.body),
            alt: built.alt,
            paper: true,
          },
          generator: { name, version: 1, seed, params: {} },
          sourceNote: `Original WitCheck drawing, generated. ${IDEA_SOURCES[name]}`,
          review: "pending",
        });
      }
      throw new Error(`${name}: no valid layout for seed ${seed}`);
    },
  };
}

/** Three pictures side by side: "The left one", "The middle one", "The right one". */
export function trio(correct: number) {
  return fixedOptions(
    ["The left one", "The middle one", "The right one"],
    correct,
  );
}
export const SIDE = ["left", "middle", "right"] as const;

type Style = { f?: string; s?: string; w?: number; d?: string; r?: number };
const paint = ({ f = "none", s = INK, w = 3, d }: Style) =>
  `fill="${f}" stroke="${s}" stroke-width="${n(w)}"${d ? ` stroke-dasharray="${d}"` : ""}`;

export const at = (x: number, y: number, body: string, turn = 0, scale = 1) =>
  `<g transform="translate(${n(x)} ${n(y)})${turn ? ` rotate(${n(turn)})` : ""}${scale === 1 ? "" : ` scale(${scale})`}">${body}</g>`;
export const line = (a: P, b: P, style: Style = {}) =>
  `<line x1="${n(a[0])}" y1="${n(a[1])}" x2="${n(b[0])}" y2="${n(b[1])}" ${paint(style)}/>`;
export const circle = (c: P, r: number, style: Style = {}) =>
  `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" ${paint(style)}/>`;
export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  style: Style = {},
) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${style.r ? ` rx="${style.r}"` : ""} ${paint(style)}/>`;
const list = (points: readonly P[]) =>
  points.map((p) => `${n(p[0])},${n(p[1])}`).join(" ");
export const polygon = (points: readonly P[], style: Style = {}) =>
  `<polygon points="${list(points)}" ${paint(style)}/>`;
export const polyline = (points: readonly P[], style: Style = {}) =>
  `<polyline points="${list(points)}" ${paint(style)}/>`;

/** Width of a three-picture row, and where each picture's 180-wide tile starts. */
export const ROW = 600;
export const tileX = (index: number) => 10 + index * 200;

export const range = (count: number) =>
  Array.from({ length: count }, (_, i) => i);

export function tiles(
  height: number,
  draw: (index: number) => string,
  y = 0,
): string {
  return range(3)
    .map(
      (i) =>
        rect(tileX(i), y + 4, 180, height - 8, { r: 10, w: 1.5, s: GREY }) +
        at(tileX(i), y, draw(i)),
    )
    .join("");
}

/**
 * Draws marks from top to bottom, whatever order they come in. Players can
 * read the markup, and the right answer must not be the first mark in it
 * (CLAUDE.md rule 1).
 */
export const scatter = (marks: readonly (readonly [P, string])[]) =>
  [...marks]
    .sort(([a], [b]) => a[1] - b[1] || a[0] - b[0])
    .map(([, drawing]) => drawing)
    .join("");

/** Three neighbouring counts containing the right one, in rising order. */
export function counts(rng: Rng, right: number, one: string, many: string) {
  const first = Math.max(1, right - rng.int(0, 2));
  const text = (v: number) => `${v} ${v === 1 ? one : many}`;
  return fixedOptions(
    [text(first), text(first + 1), text(first + 2)],
    right - first,
  );
}

/** An arrow head at `to`, pointing away from `from`. */
export function head(from: P, to: P, size = 13, style: Style = {}): string {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const wing = (o: number): P => [
    to[0] - size * Math.cos(a + o),
    to[1] - size * Math.sin(a + o),
  ];
  return polygon([to, wing(0.45), wing(-0.45)], { f: INK, w: 1, ...style });
}

export const squares = (
  x: number,
  y: number,
  cols: number,
  rows: number,
  size: number,
  shade = PALE,
) =>
  range(cols + 1)
    .map((i) =>
      line([x + i * size, y], [x + i * size, y + rows * size], {
        s: shade,
        w: 1,
      }),
    )
    .join("") +
  range(rows + 1)
    .map((j) =>
      line([x, y + j * size], [x + cols * size, y + j * size], {
        s: shade,
        w: 1,
      }),
    )
    .join("");

/** Signs that are easy to tell apart and to name. */
export const SIGNS = ["star", "moon", "drop", "house", "heart"] as const;
export type Sign = (typeof SIGNS)[number];
export function sign(name: Sign, c: P, r = 13, fill = INK): string {
  const style = { f: fill, w: 2 };
  const path = (d: string) => `<path d="${d}" ${paint(style)}/>`;
  const [x, y] = c;
  const p = (dx: number, dy: number) => `${n(x + dx * r)},${n(y + dy * r)}`;
  switch (name) {
    case "star":
      return polygon(
        range(10).map((i): P => {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const q = i % 2 ? r * 0.45 : r * 1.1;
          return [x + q * Math.cos(a), y + q * Math.sin(a)];
        }),
        style,
      );
    case "moon":
      return path(
        `M${p(0.35, -1)} A${n(r)},${n(r)} 0 1 0 ${p(0.35, 1)} A${n(r * 1.15)},${n(r * 1.15)} 0 0 1 ${p(0.35, -1)} Z`,
      );
    case "drop":
      return path(
        `M${p(0, -1.15)} C${p(0.5, -0.3)} ${p(0.8, 0)} ${p(0.8, 0.35)} A${n(r * 0.8)},${n(r * 0.75)} 0 0 1 ${p(-0.8, 0.35)} C${p(-0.8, 0)} ${p(-0.5, -0.3)} ${p(0, -1.15)} Z`,
      );
    case "house":
      return polygon(
        (
          [
            [-0.8, 0.95],
            [-0.8, -0.1],
            [-1.1, -0.1],
            [0, -1.1],
            [1.1, -0.1],
            [0.8, -0.1],
            [0.8, 0.95],
          ] as P[]
        ).map(([a, b]): P => [x + a * r, y + b * r]),
        style,
      );
    case "heart":
      return path(
        `M${p(0, 1)} C${p(-1.5, 0)} ${p(-1, -1.1)} ${p(0, -0.45)} C${p(1, -1.1)} ${p(1.5, 0)} ${p(0, 1)} Z`,
      );
  }
}

export const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Points along a smooth curve through `points` (Catmull–Rom). */
export function curve(points: readonly P[], closed = false, steps = 14): P[] {
  const out: P[] = [];
  const count = points.length;
  const get = (i: number): P =>
    closed
      ? points[(i + count) % count]!
      : points[Math.min(count - 1, Math.max(0, i))]!;
  for (let i = 0; i < (closed ? count : count - 1); i += 1) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const f = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(points[count - 1]!);
  return out;
}

export type Crossing = { p: P; angle: number };
/**
 * Where two polylines cross, with the acute angle in degrees. Pass the same
 * one twice, with `same`, for its crossings with itself.
 */
export function crossings(a: readonly P[], b: readonly P[], same = false) {
  const out: Crossing[] = [];
  for (let i = 0; i < a.length - 1; i += 1)
    for (let j = same ? i + 2 : 0; j < b.length - 1; j += 1) {
      const [p, q, r, s] = [a[i]!, a[i + 1]!, b[j]!, b[j + 1]!];
      const d1: P = [q[0] - p[0], q[1] - p[1]];
      const d2: P = [s[0] - r[0], s[1] - r[1]];
      const det = d1[0] * d2[1] - d1[1] * d2[0];
      if (Math.abs(det) < 1e-9) continue;
      const t = ((r[0] - p[0]) * d2[1] - (r[1] - p[1]) * d2[0]) / det;
      const u = ((r[0] - p[0]) * d1[1] - (r[1] - p[1]) * d1[0]) / det;
      if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
      const sin = Math.abs(det) / (Math.hypot(...d1) * Math.hypot(...d2));
      out.push({
        p: [p[0] + t * d1[0], p[1] + t * d1[1]],
        angle: (Math.asin(Math.min(1, sin)) * 180) / Math.PI,
      });
    }
  return out;
}

/** Crossings people can read: not too slanted, and not on top of each other. */
export const readable = (found: Crossing[], angle = 35, gap = 22) =>
  found.every((c) => c.angle >= angle) &&
  found.every((c, i) => found.every((d, j) => j <= i || dist(c.p, d.p) >= gap));

export function inside(point: P, shape: readonly P[]): boolean {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) {
    const [a, b] = [shape[i]!, shape[j]!];
    if (
      a[1] > point[1] !== b[1] > point[1] &&
      point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]
    )
      hit = !hit;
  }
  return hit;
}

/** Distance from a point to the segment ab. */
export function toSegment(p: P, a: P, b: P): number {
  const d: P = [b[0] - a[0], b[1] - a[1]];
  const len = d[0] ** 2 + d[1] ** 2;
  const t = len
    ? Math.max(
        0,
        Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / len),
      )
    : 0;
  return dist(p, [a[0] + t * d[0], a[1] + t * d[1]]);
}
export const toLine = (p: P, points: readonly P[]) =>
  Math.min(...points.slice(1).map((q, i) => toSegment(p, points[i]!, q)));

export const spin = (p: P, degrees: number): P => {
  const a = (degrees * Math.PI) / 180;
  return [
    p[0] * Math.cos(a) - p[1] * Math.sin(a),
    p[0] * Math.sin(a) + p[1] * Math.cos(a),
  ];
};
export const move = (p: P, by: P): P => [p[0] + by[0], p[1] + by[1]];

/** A square of a board; `key` and `unkey` turn it into text and back. */
export type Cell = readonly [number, number];
export const key = (c: Cell) => `${c[0]},${c[1]}`;
export const unkey = (k: string): Cell => {
  const [a, b] = k.split(",").map(Number);
  return [a!, b!];
};
/** Up, right, down, left. */
export const STEPS: readonly Cell[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const step = (c: Cell, d: number): Cell => {
  const s = STEPS[((d % 4) + 4) % 4]!;
  return [c[0] + s[0], c[1] + s[1]];
};
export const neighbours = (c: Cell) => range(4).map((d) => step(c, d));
export const onBoard = (c: Cell, cols: number, rows: number) =>
  c[0] >= 0 && c[0] < cols && c[1] >= 0 && c[1] < rows;

/** An uneven round shape: its radius wobbles in a few waves. */
export type Blob = number[];
export function blob(rng: Rng, wobble = 0.17): Blob {
  const waves = [2, 3, 4, 5].map((k) => ({
    k,
    size: (wobble * (0.5 + rng.next())) / Math.sqrt(k / 2),
    turn: rng.next() * Math.PI * 2,
  }));
  return range(48).map((i) => {
    const a = (i / 48) * Math.PI * 2;
    return waves.reduce((r, w) => r + w.size * Math.cos(w.k * a + w.turn), 1);
  });
}
export const blobPoints = (b: Blob, c: P, r: number): P[] =>
  b.map((v, i): P => {
    const a = (i / b.length) * Math.PI * 2;
    return [c[0] + v * r * Math.cos(a), c[1] + v * r * Math.sin(a)];
  });
/** Share of the area in which two blobs with the same centre differ. */
export const blobDifference = (a: Blob, b: Blob) =>
  a.reduce((s, v, i) => s + Math.abs(v * v - b[i]! * b[i]!), 0) /
  a.reduce((s, v) => s + v * v, 0);

/** A connected random group of squares. */
export function cluster(rng: Rng, size: number, cols: number, rows: number) {
  const cells: Cell[] = [[rng.int(0, cols - 1), rng.int(0, rows - 1)]];
  const has = new Set([key(cells[0]!)]);
  for (let tries = 0; cells.length < size && tries < 500; tries += 1) {
    const next = rng.pick(neighbours(rng.pick(cells)));
    if (!onBoard(next, cols, rows) || has.has(key(next))) continue;
    has.add(key(next));
    cells.push(next);
  }
  return cells;
}

/** The outline of a group of squares, as separate edges. */
export function outline(cells: readonly Cell[]): [P, P][] {
  const has = new Set(cells.map(key));
  const edge: ((c: Cell) => [P, P])[] = [
    ([x, y]) => [
      [x, y],
      [x + 1, y],
    ],
    ([x, y]) => [
      [x + 1, y],
      [x + 1, y + 1],
    ],
    ([x, y]) => [
      [x + 1, y + 1],
      [x, y + 1],
    ],
    ([x, y]) => [
      [x, y + 1],
      [x, y],
    ],
  ];
  return cells.flatMap((c) =>
    range(4)
      .filter((d) => !has.has(key(step(c, d))))
      .map((d) => edge[d]!(c)),
  );
}
/** Squares turned by quarter turns, flipped if asked, and moved to the corner. */
export function turned(cells: readonly Cell[], quarters: number, flip = false) {
  let out = cells.map(([x, y]): Cell => (flip ? [-x, y] : [x, y]));
  for (let i = 0; i < quarters; i += 1)
    out = out.map(([x, y]): Cell => [-y, x]);
  const x0 = Math.min(...out.map((c) => c[0]));
  const y0 = Math.min(...out.map((c) => c[1]));
  return out.map(([x, y]): Cell => [x - x0, y - y0]);
}
export const shapeKey = (cells: readonly Cell[]) =>
  cells.map(key).sort().join(" ");
