/** Figures and patterns: illusions, symmetry, counting, adding and fitting. */
import {
  at,
  circle,
  cluster,
  counts,
  dist,
  fixedOptions,
  GREY,
  head,
  INK,
  key,
  label,
  line,
  neighbours,
  outline,
  polygon,
  polyline,
  range,
  rect,
  ROW,
  scatter,
  shapeKey,
  shuffleOptions,
  SIDE,
  sign,
  SIGNS,
  spin,
  squares,
  tiles,
  trio,
  turned,
  visual,
  type Cell,
  type P,
  type Rng,
  type Sign,
} from "./kit";

const LETTERS = ["P", "Q", "R"] as const;

/** Line figures; which can be drawn in one go? */
export const oneStroke = visual("one-stroke", (rng) => {
  type Edge = [Cell, Cell];
  const every: Edge[] = range(9).flatMap((i) => {
    const a: Cell = [i % 3, Math.floor(i / 3)];
    return (
      [
        [1, 0],
        [0, 1],
        [1, 1],
        [-1, 1],
      ] as Cell[]
    )
      .map((d): Cell => [a[0] + d[0], a[1] + d[1]])
      .filter((b) => b[0] >= 0 && b[0] < 3 && b[1] < 3)
      .map((b): Edge => [a, b]);
  });
  const odd = (edges: Edge[]) => {
    const degree = new Map<string, number>();
    for (const p of edges.flat())
      degree.set(key(p), (degree.get(key(p)) ?? 0) + 1);
    return [...degree.values()].filter((v) => v % 2).length;
  };
  const make = (good: boolean): Edge[] | null => {
    const edges = rng.shuffle(every).slice(0, rng.int(8, 10));
    // Two slanted lines may not cross between the corners.
    const middle = edges
      .filter(([a, b]) => a[0] !== b[0] && a[1] !== b[1])
      .map(([a, b]) => `${a[0] + b[0]},${a[1] + b[1]}`);
    if (new Set(middle).size < middle.length) return null;
    const seen = new Set([key(edges[0]![0])]);
    for (let t = 0; t < 10; t += 1)
      for (const [a, b] of edges)
        if (seen.has(key(a)) || seen.has(key(b))) seen.add(key(a)).add(key(b));
    if (edges.some(([a]) => !seen.has(key(a)))) return null;
    return (good ? odd(edges) === 2 : odd(edges) === 4) ? edges : null;
  };
  const right = rng.int(0, 2);
  const find = (good: boolean) => {
    for (let t = 0; t < 400; t += 1) {
      const f = make(good);
      if (f) return f;
    }
    return null;
  };
  const figures = range(3).map((i) => find(i === right));
  if (figures.some((f) => !f)) return null;
  return {
    prompt:
      "Which figure can you draw in one go, without lifting your pencil and without going over any line twice?",
    choice: trio(right),
    rule: `In the ${SIDE[right]} figure only two corners have an odd number of lines: start at one and finish at the other. The others have four such corners, which is too many.`,
    width: ROW,
    height: 184,
    body: tiles(184, (i) => {
      const p = (c: Cell): P => [30 + c[0] * 60, 32 + c[1] * 60];
      const edges = figures[i]!;
      return (
        edges.map(([a, b]) => line(p(a), p(b), { w: 4 })).join("") +
        [...new Map(edges.flat().map((c) => [key(c), c])).values()]
          .map((c) => circle(p(c), 6, { f: INK, w: 1 }))
          .join("")
      );
    }),
    alt: "Three figures made of straight lines between black dots.",
  };
});

/** Notched discs that suggest a white shape. */
export const ghostShape = visual("ghost-shape", (rng) => {
  const corners = rng.int(4, 7);
  const c: P = [205, 160];
  const start = rng.int(0, 359);
  const points = range(corners).map((i): P => {
    const q = spin(
      [rng.int(88, 122), 0],
      start + (i * 360) / corners + rng.int(-9, 9),
    );
    return [c[0] + q[0], c[1] + q[1]];
  });
  // Every corner sticks out, and none is too flat to count.
  const turns = points.map((b, i) => {
    const a = points[(i + corners - 1) % corners]!;
    const d = points[(i + 1) % corners]!;
    const u = [b[0] - a[0], b[1] - a[1]] as P;
    const v = [d[0] - b[0], d[1] - b[1]] as P;
    return (
      (Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) /
      Math.PI
    );
  });
  if (turns.some((t) => t < 30)) return null;
  // Whole discs stand around as a distraction.
  const extra = range(3).map((): P => [rng.int(26, 384), rng.int(26, 294)]);
  if (
    extra.some(
      (e, i) =>
        points.some((p) => dist(p, e) < 62) ||
        dist(e, c) < 142 ||
        extra.some((o, j) => j > i && dist(o, e) < 54),
    )
  )
    return null;
  return {
    prompt:
      "The black discs with a piece missing make you see a white shape that isn't drawn. How many corners does that shape have?",
    choice: counts(rng, corners, "corner", "corners"),
    rule: `The white shape has a corner at each disc with a piece missing: ${corners}. The whole discs have nothing to do with it.`,
    width: 410,
    height: 320,
    body:
      [...points, ...extra]
        .sort((a, b) => a[1] - b[1])
        .map((p) => circle(p, 23, { f: INK, w: 1 }))
        .join("") + polygon(points, { f: "#fff", s: "#fff", w: 1 }),
    alt: "Black discs on white. Some have a wedge missing and some are whole.",
  };
});

/** Simple outlines, drawn as points along their lines. */
const BIG: Record<string, P[][]> = {
  "A triangle": [
    [
      [0, -100],
      [105, 80],
      [-105, 80],
      [0, -100],
    ],
  ],
  "A square": [
    [
      [-88, -88],
      [88, -88],
      [88, 88],
      [-88, 88],
      [-88, -88],
    ],
  ],
  "A cross": [
    [
      [-92, -92],
      [92, 92],
    ],
    [
      [92, -92],
      [-92, 92],
    ],
  ],
  "A ring": [range(21).map((i) => spin([98, 0], i * 18))],
};
/** A big sign made of small ones of another kind. */
export const bigSign = visual("big-sign", (rng) => {
  const names = rng.shuffle(Object.keys(BIG));
  const [big, small, other] = names as [string, string, string];
  const tiny = (p: P) =>
    at(
      p[0],
      p[1],
      BIG[small]!.map((l) =>
        polyline(
          l.map((q): P => [q[0] * 0.1, q[1] * 0.1]),
          { w: 3 },
        ),
      ).join(""),
    );
  const spots: P[] = [];
  for (const path of BIG[big]!)
    for (let i = 1; i < path.length; i += 1) {
      // Evenly spaced along each side, with one at every corner.
      const [a, b] = [path[i - 1]!, path[i]!];
      const n = Math.max(1, Math.round(dist(a, b) / 32));
      for (let k = 0; k <= n; k += 1) {
        const p: P = [
          a[0] + ((b[0] - a[0]) * k) / n,
          a[1] + ((b[1] - a[1]) * k) / n,
        ];
        if (spots.every((s) => dist(s, p) >= 25)) spots.push(p);
      }
    }
  return {
    prompt:
      "Many small signs are arranged to make one big sign. What is the big one?",
    choice: shuffleOptions(rng, big, [small, other]),
    rule: `The small signs are each ${small.toLowerCase()}, but together they make ${big.toLowerCase()}.`,
    width: 270,
    height: 260,
    body: at(135, 128, spots.map(tiny).join("")),
    alt: "Many small equal signs that together form one large sign.",
  };
});

/** A shape at the water's edge and three reflections. */
export const reflection = visual("reflection", (rng) => {
  const shape = cluster(rng, rng.int(6, 8), 4, 4);
  const same = (a: Cell[], b: Cell[]) =>
    shapeKey(turned(a, 0)) === shapeKey(turned(b, 0));
  const down = shape.map(([x, y]): Cell => [x, -y]);
  const round = shape.map(([x, y]): Cell => [-x, -y]);
  const side = shape.map(([x, y]): Cell => [-x, y]);
  const options = [down, round, rng.next() < 0.5 ? side : shape];
  if (same(down, round) || same(down, options[2]!) || same(round, options[2]!))
    return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const S = 30;
  const draw = (cells: Cell[], fill: string) => {
    const flat = turned(cells, 0);
    const w = Math.max(...flat.map((c) => c[0])) + 1;
    return {
      h: Math.max(...flat.map((c) => c[1])) + 1,
      body:
        flat
          .map((c) =>
            rect((c[0] - w / 2) * S, c[1] * S, S, S, {
              f: fill,
              s: fill,
              w: 1,
            }),
          )
          .join("") +
        outline(flat)
          .map(([a, b]) =>
            line(
              [(a[0] - w / 2) * S, a[1] * S],
              [(b[0] - w / 2) * S, b[1] * S],
              {
                w: 4,
              },
            ),
          )
          .join(""),
    };
  };
  const top = draw(shape, "#b9b9b9");
  return {
    prompt:
      "This piece stands at the edge of still water. What does its reflection in the water look like?",
    choice: trio(right),
    rule: `Water turns a thing upside down but keeps left on the left, as in the ${SIDE[right]} picture.`,
    width: ROW,
    height: 320,
    body:
      at(300, 136 - top.h * S, top.body) +
      line([190, 140], [410, 140], { w: 4 }) +
      range(3)
        .map((i) =>
          line([215 + i * 70, 150], [245 + i * 70, 150], { w: 2, s: GREY }),
        )
        .join("") +
      tiles(
        156,
        (i) => {
          const d = draw(options[order[i]!]!, "#dedede");
          return at(90, 78 - (d.h * S) / 2, d.body);
        },
        162,
      ),
    alt: "A grey piece made of squares above a water line. Below are three lighter pieces.",
  };
});

/** Flat view of 3D points, seen from above in front. */
const iso = (x: number, y: number, z: number, s: number): P => [
  (x - y) * 0.866 * s,
  (x + y) * 0.5 * s - z * s,
];
/** A block building; how does it look from the front? */
export const frontView = visual("front-view", (rng) => {
  const N = 3;
  const h = range(N).map(() => range(N).map(() => rng.int(0, 3))); // h[x][y]
  const total = h.flat().reduce((s, v) => s + v, 0);
  if (total < 8 || total > 14) return null;
  // No column hides another one's top, so the picture shows every height.
  for (const x of range(N))
    for (const y of range(N))
      for (let k = 1; x + k < N && y + k < N; k += 1)
        if (h[x + k]![y + k]! >= h[x]![y]! + k) return null;
  for (const x of range(N))
    for (const y of range(N))
      if (
        (h[x]![y + 1] ?? 0) > h[x]![y]! + 1 ||
        (h[x + 1]?.[y] ?? 0) > h[x]![y]! + 1
      )
        return null;
  const front = h.map((col) => Math.max(...col));
  const side = range(N)
    .map((y) => Math.max(...h.map((col) => col[y]!)))
    .reverse();
  const flip = [...front].reverse();
  const options = [front, side, flip];
  if (new Set(options.map(String)).size < 3 || front.includes(0)) return null;
  if (side.includes(0)) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const S = 36;
  const cubes = range(N * N).flatMap((i) => {
    const [x, y] = [i % N, Math.floor(i / N)];
    return range(h[x]![y]!).map((z) => [x, y, z] as const);
  });
  const building = cubes
    .sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))
    .map(([x, y, z]) => {
      const p = (a: number, b: number, c: number) =>
        iso(x + a, y + b, z + c, S);
      return (
        polygon([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], {
          f: "#fff",
          w: 2,
        }) +
        polygon([p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)], {
          f: "#b9b9b9",
          w: 2,
        }) +
        polygon([p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)], {
          f: "#e6e6e6",
          w: 2,
        })
      );
    })
    .join("");
  const tip = iso(1.5, 3.5, 0, S);
  const tail = iso(1.5, 5.1, 0, S);
  return {
    prompt:
      "You stand at the arrow and look straight at the dark sides of this building. What do you see?",
    choice: trio(right),
    rule: `Seen from the arrow, the highest towers from left to right are ${front.join(", ")} blocks tall, as in the ${SIDE[right]} picture.`,
    width: ROW,
    height: 390,
    body:
      at(
        315,
        128,
        polygon(
          [iso(0, 0, 0, S), iso(3, 0, 0, S), iso(3, 3, 0, S), iso(0, 3, 0, S)],
          { f: "#f6f6f6", w: 1.5, s: GREY },
        ) +
          building +
          line(tail, tip, { w: 6 }) +
          head(tail, iso(1.5, 3.2, 0, S), 20),
      ) +
      tiles(
        136,
        (i) =>
          options[order[i]!]!.flatMap((v, x) =>
            range(v).map((z) =>
              rect(36 + x * 36, 118 - (z + 1) * 36, 36, 36, {
                f: "#b9b9b9",
                w: 2.5,
              }),
            ),
          ).join(""),
        250,
      ),
    alt: "A building of cubes seen from above at a slant, with an arrow pointing at one side. Below are three flat views made of squares.",
  };
});

/** Pieces of lines that lie inside a rectangle. */
function clipped(
  paths: P[][],
  test: (p: P) => boolean,
  to: (p: P) => P,
  w: number,
) {
  let out = "";
  for (const path of paths) {
    let run: P[] = [];
    for (const p of [...path, null]) {
      if (p && test(p)) run.push(p);
      else {
        if (run.length > 1) out += polyline(run.map(to), { w });
        run = [];
      }
    }
  }
  return out;
}
/** A hole in a pattern of rings; which patch fits? */
export const patch = visual("patch", (rng) => {
  const GAP = 19;
  const eye: P = [rng.int(40, 320), rng.int(20, 190)];
  const hole: P = [rng.int(60, 220), rng.int(35, 95)];
  const [W, H] = [84, 72];
  const mid: P = [hole[0] + W / 2, hole[1] + H / 2];
  // Far enough from the centre for a clear direction, but still curved.
  if (dist(eye, mid) < 85 || dist(eye, mid) > 190) return null;
  const rings = (c: P, by = 0) =>
    range(22).map((k) =>
      range(361).map((a): P => {
        const q = spin([GAP * (k + 0.5) + by, 0], a);
        return [c[0] + q[0], c[1] + q[1]];
      }),
    );
  const inHole = (p: P) =>
    p[0] >= hole[0] &&
    p[0] <= hole[0] + W &&
    p[1] >= hole[1] &&
    p[1] <= hole[1] + H;
  const mirrored: P = [2 * mid[0] - eye[0], eye[1]];
  // A mirrored centre must lie in a clearly different direction.
  if (Math.abs(eye[0] - mid[0]) < 50 || Math.abs(eye[1] - mid[1]) < 35)
    return null;
  const options = [rings(eye), rings(eye, GAP / 2), rings(mirrored)];
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  return {
    prompt:
      "A piece was cut out of this pattern. Which piece makes every line run on?",
    choice: trio(right),
    rule: `Only the lines of the ${SIDE[right]} piece meet the lines around the hole. In the others they are shifted or bend the wrong way.`,
    width: ROW,
    height: 366,
    body:
      at(
        120,
        8,
        rect(0, 0, 360, 210, { f: "#fff", w: 3 }) +
          clipped(
            rings(eye),
            (p) =>
              p[0] >= 0 &&
              p[0] <= 360 &&
              p[1] >= 0 &&
              p[1] <= 210 &&
              !inHole(p),
            (p) => p,
            5,
          ) +
          rect(-5, -5, 370, 220, { s: "#fff", w: 10 }) +
          rect(0, 0, 360, 210, { w: 3 }) +
          rect(hole[0], hole[1], W, H, { f: "#fff", w: 2, d: "6 5" }),
      ) +
      tiles(
        134,
        (i) =>
          at(
            90 - W * 0.68,
            67 - H * 0.68,
            rect(0, 0, W * 1.36, H * 1.36, { f: "#fff", w: 2 }) +
              clipped(
                options[order[i]!]!,
                inHole,
                (p): P => [(p[0] - hole[0]) * 1.36, (p[1] - hole[1]) * 1.36],
                6.8,
              ) +
              rect(-6, -6, W * 1.36 + 12, H * 1.36 + 12, {
                s: "#fff",
                w: 12,
              }) +
              rect(0, 0, W * 1.36, H * 1.36, { w: 2 }),
          ),
        230,
      ),
    alt: "A pattern of curved parallel lines with an empty rectangle in it. Below are three rectangular pieces with curved lines, drawn a little larger.",
  };
});

/** A shape with one square too many. */
export const makeSymmetric = visual("make-symmetric", (rng) => {
  const symmetric = (cells: Cell[]) => {
    const own = shapeKey(turned(cells, 0));
    return range(4).some((q) => shapeKey(turned(cells, q, true)) === own);
  };
  const half = cluster(rng, rng.int(4, 6), 3, 5);
  const both = [
    ...new Map(
      half
        .flatMap(([x, y]): Cell[] => [
          [x, y],
          [-1 - x, y],
        ])
        .map((c) => [key(c), c]),
    ).values(),
  ];
  const has = new Set(both.map(key));
  if (!half.some((c) => c[0] === 0) || both.length < 8) return null;
  // Not a plain block: the outline has some shape to it.
  const tall = new Set(both.map((c) => c[1])).size;
  const wide = new Set(both.map((c) => c[0])).size;
  if (tall * wide - both.length < 4) return null;
  const around = rng.shuffle(
    [
      ...new Map(both.flatMap(neighbours).map((c) => [key(c), c])).values(),
    ].filter((c) => !has.has(key(c)) && c[0] >= -3 && c[0] < 3),
  );
  const extra = around[0];
  if (!extra) return null;
  const all = [...both, extra];
  const without = (c: Cell) => all.filter((d) => key(d) !== key(c));
  const fixes = all.filter((c) => symmetric(without(c)));
  if (fixes.length !== 1 || symmetric(all)) return null;
  // Wrong choices stick out too.
  const ends = rng
    .shuffle(
      both.filter(
        (c) =>
          neighbours(c).filter((d) => all.some((e) => key(e) === key(d)))
            .length <= 2,
      ),
    )
    .slice(0, 2);
  if (ends.length < 2) return null;
  const named = [extra, ...ends].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const right = named.findIndex((c) => key(c) === key(extra));
  const turn = rng.int(0, 3);
  const view = turned(all, turn);
  const S = 46;
  const w = Math.max(...view.map((c) => c[0])) + 1;
  const h = Math.max(...view.map((c) => c[1])) + 1;
  return {
    prompt:
      "Take away one marked square, so that the shape becomes the same on both sides of a fold line. Which one?",
    choice: fixedOptions(["Square P", "Square Q", "Square R"], right),
    rule: `Without square ${LETTERS[right]} the shape can be folded onto itself. Taking away either of the others doesn't do it.`,
    width: w * S + 20,
    height: h * S + 20,
    body: view
      .map((c, i) => {
        const [x, y] = [10 + c[0] * S, 10 + c[1] * S];
        const k = named.findIndex((d) => key(d) === key(all[i]!));
        return (
          rect(x, y, S, S, { f: k < 0 ? "#cfcfcf" : "#fff", w: 3 }) +
          (k < 0 ? "" : label(x + S / 2, y + S / 2, LETTERS[k]!, 24))
        );
      })
      .join(""),
    alt: "A shape made of grey squares. Three squares are white and marked P, Q and R.",
  };
});

/** Two patterns laid together: dark on dark turns light. */
export const cancelOut = visual("cancel-out", (rng) => {
  const N = 4;
  const make = () => range(N * N).map(() => (rng.next() < 0.5 ? 1 : 0));
  const [a, b] = [make(), make()];
  const mix = (f: (u: number, v: number) => number) =>
    a.map((u, i) => f(u, b[i]!));
  const real = mix((u, v) => u ^ v);
  const either = mix((u, v) => u | v);
  const near = [...real];
  const both = range(N * N).filter((i) => a[i] && b[i]);
  if (both.length < 4 || both.length > 6) return null;
  near[both[0]!] = 1;
  near[rng.pick(range(N * N).filter((i) => real[i]))] = 0;
  const options = [real, either, near];
  if (new Set(options.map(String)).size < 3) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const draw = (cells: number[], s: number) =>
    cells
      .map((v, i) =>
        rect((i % N) * s, Math.floor(i / N) * s, s, s, {
          f: v ? "#3a3a3a" : "#fff",
          s: GREY,
          w: 1.5,
        }),
      )
      .join("") + rect(0, 0, N * s, N * s, { w: 4 });
  return {
    prompt:
      "Lay the two top patterns on each other. Where one square is dark, it stays dark. Where both are dark, it turns white. What do you get?",
    choice: trio(right),
    rule: `A square ends up dark only where exactly one of the two patterns is dark. That gives the ${SIDE[right]} picture.`,
    width: ROW,
    height: 346,
    body:
      at(130, 10, draw(a, 35)) +
      at(330, 10, draw(b, 35)) +
      line([288, 80], [312, 80], { w: 6 }) +
      line([300, 68], [300, 92], { w: 6 }) +
      tiles(168, (i) => at(20, 14, draw(options[order[i]!]!, 35)), 174),
    alt: "Two patterns of dark and white squares with a plus sign between them. Below are three more patterns.",
  };
});

/** Two skylines put on top of each other. */
export const addHeights = visual("add-heights", (rng) => {
  const COLS = 6;
  const [a, b] = [0, 1].map(() => range(COLS).map(() => rng.int(0, 3))) as [
    number[],
    number[],
  ];
  const sum = a.map((v, i) => v + b[i]!);
  const tallest = a.map((v, i) => Math.max(v, b[i]!));
  const near = [...sum];
  const k = rng.int(0, COLS - 2);
  [near[k], near[k + 1]] = [near[k + 1]!, near[k]!];
  const options = [sum, rng.next() < 0.5 ? tallest : [...sum].reverse(), near];
  if (new Set(options.map(String)).size < 3 || Math.max(...sum) < 5)
    return null;
  if (Math.max(...a) < 3 || Math.max(...b) < 3) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const draw = (v: number[], s: number, fill: string) =>
    v
      .flatMap((h, i) =>
        range(h).map((z) => rect(i * s, -(z + 1) * s, s, s, { f: fill, w: 2 })),
      )
      .join("") + line([-4, 0], [COLS * s + 4, 0], { w: 4 });
  return {
    prompt:
      "Each column of the right-hand picture drops onto the same column of the left-hand one. What do you get?",
    choice: trio(right),
    rule: `The column heights add up to ${sum.join(", ")}, as in the ${SIDE[right]} picture.`,
    width: ROW,
    height: 298,
    body:
      at(95, 102, draw(a, 28, "#c9c9c9")) +
      at(337, 102, draw(b, 28, "#fff")) +
      line([288, 62], [312, 62], { w: 6 }) +
      line([300, 50], [300, 74], { w: 6 }) +
      tiles(
        168,
        (i) => at(18, 152, draw(options[order[i]!]!, 24, "#e4e4e4")),
        124,
      ),
    alt: "Two pictures of stacked squares in six columns with a plus sign between them. Below are three taller pictures.",
  };
});

/** Six pictures that keep one rule; which other one keeps it too? */
export const sameRule = visual("same-rule", (rng) => {
  type Card = { inside: boolean; alike: boolean; dark: boolean; tilt: boolean };
  const traits = ["inside", "alike", "dark"] as const;
  const rule = rng.pick(traits);
  const value = rng.next() < 0.5;
  const card = (keeps: boolean): Card => {
    const c: Card = {
      inside: rng.next() < 0.5,
      alike: rng.next() < 0.5,
      dark: rng.next() < 0.5,
      tilt: rng.next() < 0.5,
    };
    c[rule] = keeps ? value : !value;
    return c;
  };
  const six = range(6).map(() => card(true));
  // Everything else varies in the six, so only one rule is left.
  const free = [...traits, "tilt" as const].filter((t) => t !== rule);
  if (free.some((t) => [2, 3, 4].indexOf(six.filter((c) => c[t]).length) < 0))
    return null;
  const right = rng.int(0, 2);
  const three = range(3).map((i) => card(i === right));
  const kinds = ["ring", "square", "triangle"] as const;
  const shape = (kind: string, c: P, r: number, fill: string, turn: number) =>
    kind === "ring"
      ? circle(c, r, { f: fill, w: 4 })
      : at(
          c[0],
          c[1],
          polygon(
            kind === "square"
              ? [
                  [-r * 0.9, -r * 0.9],
                  [r * 0.9, -r * 0.9],
                  [r * 0.9, r * 0.9],
                  [-r * 0.9, r * 0.9],
                ]
              : [
                  [0, -r * 1.15],
                  [r * 1.1, r * 0.8],
                  [-r * 1.1, r * 0.8],
                ],
            { f: fill, w: 4 },
          ),
          turn,
        );
  const draw = (c: Card) => {
    const big = rng.pick(kinds);
    const small = c.alike ? big : rng.pick(kinds.filter((k) => k !== big));
    const turn = c.tilt ? 20 : 0;
    const spot: P = c.inside
      ? [0, 6]
      : (spin([60, 0], rng.pick([-40, 40, 140, 220])) as P);
    const centre: P = c.inside ? [0, 0] : [-spot[0] * 0.35, -spot[1] * 0.35];
    return (
      shape(big, centre, c.inside ? 42 : 34, "#fff", turn) +
      shape(
        small,
        [centre[0] + spot[0], centre[1] + spot[1]],
        12,
        c.dark ? INK : "#fff",
        0,
      )
    );
  };
  const words = {
    inside: [
      "the small shape is outside the big one",
      "the small shape is inside the big one",
    ],
    alike: [
      "the two shapes are of different kinds",
      "the two shapes are of the same kind",
    ],
    dark: ["the small shape is white", "the small shape is black"],
  }[rule][value ? 1 : 0]!;
  return {
    prompt:
      "The six pictures at the top all follow one rule. Which of the three pictures below follows it too?",
    choice: trio(right),
    rule: `In all six, ${words}. Only the ${SIDE[right]} picture below does that too.`,
    width: ROW,
    height: 428,
    body:
      six
        .map((c, i) =>
          at(
            108 + (i % 3) * 192,
            66 + Math.floor(i / 3) * 124,
            rect(-84, -56, 168, 114, { w: 2, s: GREY, f: "#f4f4f4" }) + draw(c),
          ),
        )
        .join("") +
      line([10, 258], [590, 258], { w: 4 }) +
      tiles(152, (i) => at(90, 76, draw(three[i]!)), 270),
    alt: "Six pictures in two rows, each with a big and a small shape. Below a line are three more pictures of the same sort.",
  };
});

/** Three clocks; on one the hands can't be right. */
export const brokenClock = visual("broken-clock", (rng) => {
  const right = rng.int(0, 2);
  const clocks = range(3).map((i) => {
    const hour = rng.int(1, 12);
    const minute = rng.pick(
      i === right ? [30, 25, 35] : [0, 15, 30, 45, 20, 40],
    );
    // The hour hand creeps on with the minutes; here it stays on the hour.
    return {
      minute,
      hour,
      angle: hour * 30 + (i === right ? 0 : minute / 2),
    };
  });
  const m = clocks[right]!.minute;
  if (clocks.filter((c, i) => i !== right && c.minute !== 0).length < 1)
    return null;
  if (
    clocks.some((c) => {
      const gap = Math.abs(
        ((((c.angle - c.minute * 6) % 360) + 540) % 360) - 180,
      );
      return 180 - gap > 340 || gap > 165;
    })
  )
    return null;
  return {
    prompt:
      "On a good clock both hands move steadily. On which of these clocks can the hands never stand like this?",
    choice: trio(right),
    rule: `At ${m} minutes past, the hour hand must be about halfway to the next hour. On the ${SIDE[right]} clock it still points exactly at the hour.`,
    width: ROW,
    height: 196,
    body: tiles(196, (i) => {
      const c = clocks[i]!;
      const hand = (angle: number, length: number, w: number) => {
        const u = spin([0, -length], angle);
        return line([-u[0] * 0.12, -u[1] * 0.12], u, { w });
      };
      return at(
        90,
        98,
        circle([0, 0], 80, { f: "#fff", w: 4 }) +
          range(12)
            .map((k) => {
              const u = spin([0, -1], k * 30);
              return line(
                [u[0] * (k % 3 ? 69 : 62), u[1] * (k % 3 ? 69 : 62)],
                [u[0] * 75, u[1] * 75],
                { w: k % 3 ? 3 : 5 },
              );
            })
            .join("") +
          hand(c.angle, 42, 8) +
          hand(c.minute * 6, 64, 4) +
          circle([0, 0], 5, { f: INK }),
      );
    }),
    alt: "Three clock faces with marks for the hours and two hands each.",
  };
});

/** Patterns turned upside down; which stays the same? */
export const halfTurn = visual("half-turn", (rng) => {
  const N = 5;
  const last = N * N - 1;
  const mirror = (i: number) => Math.floor(i / N) * N + (N - 1 - (i % N));
  const flipY = (i: number) => (N - 1 - Math.floor(i / N)) * N + (i % N);
  const same = (p: number[], f: (i: number) => number) =>
    p.every((v, i) => v === p[f(i)]);
  const make = (f: (i: number) => number) => {
    const p = range(N * N).map(() => (rng.next() < 0.45 ? 1 : 0));
    range(N * N).forEach((i) => {
      p[f(i)] = p[i]!;
    });
    return p;
  };
  const turn = (i: number) => last - i;
  const real = make(turn);
  const decoys = [make(mirror), make(flipY)];
  const filled = (p: number[]) => p.reduce((s, v) => s + v, 0);
  if (same(real, mirror) || same(real, flipY)) return null;
  if (decoys.some((d) => same(d, turn))) return null;
  if ([real, ...decoys].some((p) => filled(p) < 9 || filled(p) > 14))
    return null;
  // The decoys differ from their own half turn in more than a square or two.
  if (decoys.some((d) => d.filter((v, i) => v !== d[turn(i)]).length < 6))
    return null;
  const right = rng.int(0, 2);
  const shown = range(3).map((i) =>
    i === right ? real : decoys[i < right ? i : i - 1]!,
  );
  return {
    prompt:
      "Turn your screen upside down. Which of these patterns looks exactly the same as before?",
    choice: trio(right),
    rule: `Half a turn swaps opposite squares. In the ${SIDE[right]} pattern opposite squares are always alike. The others are only mirror patterns.`,
    width: ROW,
    height: 190,
    body: tiles(
      190,
      (i) =>
        shown[i]!.map((v, k) =>
          rect(15 + (k % N) * 30, 20 + Math.floor(k / N) * 30, 30, 30, {
            f: v ? "#3a3a3a" : "#fff",
            s: GREY,
            w: 1,
          }),
        ).join("") + rect(15, 20, 150, 150, { w: 3 }),
    ),
    alt: "Three patterns of dark and white squares, five by five.",
  };
});

/** Which shape has the longest way round? */
export const border = visual("border", (rng) => {
  const shapes = range(3).map(() => cluster(rng, rng.int(6, 12), 5, 5));
  const round = shapes.map((s) => outline(s).length);
  const longest = Math.max(...round);
  const right = round.indexOf(longest);
  const sizes = shapes.map((s) => s.length);
  if (round.some((r, i) => i !== right && (longest - r < 2 || longest - r > 6)))
    return null;
  // The longest border belongs to a small shape, without any hole.
  if (sizes[right] !== Math.min(...sizes)) return null;
  if (new Set(sizes).size < 3) return null;
  const holes = (s: Cell[]) => {
    const has = new Set(s.map(key));
    return range(25).some((i) => {
      const c: Cell = [i % 5, Math.floor(i / 5)];
      return !has.has(key(c)) && neighbours(c).every((d) => has.has(key(d)));
    });
  };
  if (shapes.some(holes)) return null;
  const S = 30;
  return {
    prompt:
      "An ant walks once all the way round each shape, along its edge. On which shape is the walk the longest?",
    choice: trio(right),
    rule: `The ways round are ${round.join(", ")} square sides long. The ${SIDE[right]} shape is the smallest, but has the longest edge.`,
    width: ROW,
    height: 184,
    body: tiles(184, (i) => {
      const p = ([x, y]: P): P => [15 + x * S, 17 + y * S];
      return (
        squares(15, 17, 5, 5, S, "#e2e2e2") +
        shapes[i]!.map((c) => {
          const [x, y] = p(c);
          return rect(x, y, S, S, { f: "#d2d2d2", s: "#bcbcbc", w: 1 });
        }).join("") +
        outline(shapes[i]!)
          .map(([a, b]) => line(p(a), p(b), { w: 4 }))
          .join("")
      );
    }),
    alt: "Three grey shapes made of squares, on squared paper.",
  };
});

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** Thread round a circle of nails. */
export const nailStar = visual("nail-star", (rng) => {
  const N = rng.pick([7, 8, 9, 10]);
  const steps = rng.shuffle(range(Math.floor(N / 2) - 1).map((i) => i + 2));
  const usable = steps.filter((s) => s * 2 !== N);
  if (usable.length < 2) return null;
  const real = usable[0]!;
  const options = [real, ...usable.slice(1), 1].slice(0, 3);
  if (options.length < 3) return null;
  const nail = (i: number, r: number): P => spin([0, -r], (i * 360) / N);
  const star = (s: number, r: number, w: number) =>
    range(N / gcd(N, s))
      .map((k) => line(nail(k * s, r), nail((k + 1) * s, r), { w }))
      .join("");
  const nails = (r: number, size: number) =>
    range(N)
      .map((i) => circle(nail(i, r), size, { f: INK, w: 1 }))
      .join("");
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  return {
    prompt: `A thread starts at nail 1 and always goes ${real} nails further, until it is back at nail 1. The first two stretches are drawn. What does the finished figure look like?`,
    choice: trio(right),
    rule: `Going ${real} nails on each time gives the ${SIDE[right]} figure.`,
    width: ROW,
    height: 428,
    body:
      at(
        300,
        126,
        nails(92, 5) +
          range(N)
            .map((i) => {
              const p = nail(i, 111);
              return label(p[0], p[1], String(i + 1), 16, 500);
            })
            .join("") +
          line(nail(0, 92), nail(real, 92), { w: 4 }) +
          line(nail(real, 92), nail(2 * real, 92), { w: 4 }),
      ) +
      tiles(
        172,
        (i) => at(90, 88, nails(68, 4) + star(options[order[i]!]!, 68, 3)),
        250,
      ),
    alt: "A circle of numbered nails with two stretches of thread. Below are three finished thread figures.",
  };
});

/** Squares of every size in a grid with lines missing. */
export const countSquares = visual("count-squares", (rng) => {
  const N = 3;
  const gone = new Set(
    rng
      .shuffle(
        range(N * (N + 1) * 2)
          .map((i) => {
            const level = i < N * (N + 1);
            const j = i % (N * (N + 1));
            return level
              ? `h${j % N},${Math.floor(j / N)}`
              : `v${Math.floor(j / N)},${j % N}`;
          })
          // The outer border stays whole.
          .filter((k) => {
            const [x, y] = k.slice(1).split(",").map(Number) as [
              number,
              number,
            ];
            return k[0] === "h" ? y > 0 && y < N : x > 0 && x < N;
          }),
      )
      .slice(0, rng.int(2, 4)),
  );
  let found = 0;
  for (let s = 1; s <= N; s += 1)
    for (let x = 0; x + s <= N; x += 1)
      for (let y = 0; y + s <= N; y += 1)
        if (
          range(s).every(
            (k) =>
              !gone.has(`h${x + k},${y}`) &&
              !gone.has(`h${x + k},${y + s}`) &&
              !gone.has(`v${x},${y + k}`) &&
              !gone.has(`v${x + s},${y + k}`),
          )
        )
          found += 1;
  if (found < 5 || found > 10) return null;
  const S = 88;
  return {
    prompt:
      "How many squares can you find in this figure? Count every size, also squares with lines inside them.",
    choice: counts(rng, found, "square", "squares"),
    rule: `Counting small, medium and large ones, there are ${found} squares with all four sides drawn.`,
    width: N * S + 24,
    height: N * S + 24,
    body: range(N * (N + 1))
      .map((i) => {
        const [a, b] = [i % N, Math.floor(i / N)];
        return (
          (gone.has(`h${a},${b}`)
            ? ""
            : line([12 + a * S, 12 + b * S], [12 + (a + 1) * S, 12 + b * S], {
                w: 5,
              })) +
          (gone.has(`v${b},${a}`)
            ? ""
            : line([12 + b * S, 12 + a * S], [12 + b * S, 12 + (a + 1) * S], {
                w: 5,
              }))
        );
      })
      .join(""),
    alt: "A large square divided by lines, some of which are missing.",
  };
});

/** A beetle with an unusual number of legs. */
export const legs = visual("legs", (rng) => {
  const [up, down] = [rng.int(3, 6), rng.int(3, 6)];
  const total = up + down;
  if (total === 6 || total === 8 || up === down) return null;
  const leg = (count: number, way: 1 | -1) =>
    range(count)
      .map((i) => {
        const x = 110 + ((i + 0.5) * 190) / count + rng.int(-5, 5);
        const lean = (x - 205) * 0.16;
        return polyline(
          [
            [x, 130 + way * 30],
            [x + lean, 130 + way * 78],
            [x + lean + rng.pick([-13, 13]), 130 + way * 104],
          ],
          { w: 6 },
        );
      })
      .join("");
  return {
    prompt:
      "This beetle is not like other beetles. How many legs does it have?",
    choice: counts(rng, total, "leg", "legs"),
    rule: `It has ${up} legs on one side and ${down} on the other: ${total} in all. The two feelers on its head are not legs.`,
    width: 430,
    height: 260,
    body:
      leg(up, -1) +
      leg(down, 1) +
      `<ellipse cx="205" cy="130" rx="118" ry="52" fill="#c9c9c9" stroke-width="5"/>` +
      circle([340, 130], 30, { f: "#fff", w: 5 }) +
      circle([350, 119], 4, { f: INK }) +
      circle([350, 141], 4, { f: INK }) +
      polyline(
        [
          [358, 106],
          [388, 88],
          [404, 92],
        ],
        { w: 3 },
      ) +
      polyline(
        [
          [358, 154],
          [388, 172],
          [404, 168],
        ],
        { w: 3 },
      ),
    alt: "A grey beetle seen from above, with legs on both sides and two thin feelers on its round head.",
  };
});

/** Pairs of circles; in which do they touch? */
export const touching = visual("touching", (rng) => {
  const right = rng.int(0, 2);
  const gaps = rng.shuffle([7, 9]);
  const pairs = range(3).map((i) => {
    const [a, b] = [rng.int(28, 38), rng.int(28, 38)];
    const gap = i === right ? -7 : gaps[i < right ? i : i - 1]!;
    const u = spin([(a + b + gap) / 2, 0], rng.int(0, 179));
    return { a, b, u };
  });
  return {
    prompt: "In which picture do the two circles touch or overlap?",
    choice: trio(right),
    rule: `The ${SIDE[right]} circles overlap a little. Between the others there is a gap.`,
    width: ROW,
    height: 190,
    body: tiles(190, (i) => {
      const { a, b, u } = pairs[i]!;
      return (
        circle([90 - u[0], 95 - u[1]], a, { w: 3 }) +
        circle([90 + u[0], 95 + u[1]], b, { w: 3 })
      );
    }),
    alt: "Three pictures, each with two circles close together.",
  };
});

/** A made-up word with a ring round one letter. */
export const ringedLetter = visual("ringed-letter", (rng) => {
  const word = rng.shuffle([..."BDEFHKLMNPRSTUXZ"]).slice(0, 9);
  const at1 = rng.int(1, 7);
  const S = 50;
  const x = (i: number) => 38 + i * S;
  return {
    prompt: "Which letter has a ring round it?",
    choice: shuffleOptions(rng, `The letter ${word[at1]}`, [
      `The letter ${word[at1 - 1]}`,
      `The letter ${word[at1 + 1]}`,
    ]),
    rule: `The ring is round the ${word[at1]}.`,
    width: 9 * S + 26,
    height: 120,
    body:
      word.map((c, i) => label(x(i), 62, c, 46)).join("") +
      `<ellipse cx="${x(at1) + rng.int(-3, 3)}" cy="60" rx="31" ry="42" stroke-width="5"/>`,
    alt: "A row of nine capital letters. One of them has a ring round it.",
  };
});

/** How many rows and columns? */
export const gridSize = visual("grid-size", (rng) => {
  const [rows, cols] = [rng.int(6, 9), rng.int(7, 11)];
  if (rows === cols) return null;
  const name = (r: number, c: number) => `${r} rows and ${c} columns`;
  const wrong = rng
    .shuffle([
      [rows + 1, cols],
      [rows - 1, cols],
      [rows, cols + 1],
      [rows, cols - 1],
      [rows + 1, cols + 1],
      [rows - 1, cols - 1],
    ])
    .slice(0, 2);
  const [w, h] = [420 / cols, 300 / rows];
  return {
    prompt:
      "How many rows (across) and columns (up and down) does this empty table have?",
    choice: shuffleOptions(rng, name(rows, cols), [
      name(wrong[0]![0]!, wrong[0]![1]!),
      name(wrong[1]![0]!, wrong[1]![1]!),
    ]),
    rule: `Counted along two sides, the table has ${name(rows, cols)}.`,
    width: 440,
    height: 320,
    body:
      range(cols + 1)
        .map((i) => line([10 + i * w, 10], [10 + i * w, 310], { w: 3 }))
        .join("") +
      range(rows + 1)
        .map((i) => line([10, 10 + i * h], [430, 10 + i * h], { w: 3 }))
        .join(""),
    alt: "An empty table of straight lines.",
  };
});

/** Two discs among others: the well-known trick, but not always. */
export const discSizes = visual("disc-sizes", (rng) => {
  // 0: the left disc is bigger, 1: the right one, 2: they are equal.
  const truth = rng.int(0, 2);
  const smallNear = truth === 0 ? 1 : truth === 1 ? 0 : rng.int(0, 1);
  const radius = [0, 1].map((i) => (truth === i ? 31 : 25));
  const group = (i: number) => {
    const tiny = i === smallNear;
    const [n, r, away] = tiny ? [8, 10, 49] : [6, 33, 84];
    return (
      circle([0, 0], radius[i]!, { f: INK, w: 1 }) +
      range(n)
        .map((k) => circle(spin([0, -away], (k * 360) / n), r, { w: 3 }))
        .join("")
    );
  };
  return {
    prompt: "Compare the two black discs. Which is bigger?",
    choice: fixedOptions(
      ["The left disc", "The right disc", "They are equally big"],
      truth,
    ),
    rule:
      truth === 2
        ? "Both black discs have the same width. The circles around them fool the eye."
        : `The ${SIDE[truth * 2]} disc is a quarter wider. Don't let the circles around it, or the well-known trick, fool you.`,
    width: 480,
    height: 250,
    body: at(125, 125, group(0)) + at(355, 125, group(1)),
    alt: "Two black discs, each surrounded by open circles: large ones round one disc and small ones round the other.",
  };
});

/** Two lines with fins, not always the textbook picture. */
export const finLines = visual("fin-lines", (rng) => {
  const truth = rng.int(0, 2); // 0 top longer, 1 bottom longer, 2 equal
  const outward = truth === 0 ? 1 : truth === 1 ? 0 : rng.int(0, 1);
  const length = [0, 1].map((i) => (truth === i ? 252 : 214));
  const draw = (i: number, y: number) => {
    const half = length[i]! / 2;
    // Fins that open outwards make a line look longer.
    const dir = i === outward ? 1 : -1;
    const shift = rng.int(-14, 14);
    return (
      line([210 + shift - half, y], [210 + shift + half, y], { w: 5 }) +
      [-1, 1]
        .flatMap((s) =>
          [-1, 1].map((v) =>
            line(
              [210 + shift + s * half, y],
              [210 + shift + s * half + s * dir * 30, y + v * 27],
              { w: 5 },
            ),
          ),
        )
        .join("")
    );
  };
  return {
    prompt:
      "Compare only the two level lines, without the slanted ends. Which is longer?",
    choice: fixedOptions(
      ["The top line", "The bottom line", "They are equally long"],
      truth,
    ),
    rule:
      truth === 2
        ? "Both level lines have the same length. The slanted ends fool the eye."
        : `The ${truth ? "bottom" : "top"} line really is longer, by almost a fifth, although its ends make it look short.`,
    width: 420,
    height: 210,
    body: draw(0, 55) + draw(1, 155),
    alt: "Two level lines, one above the other, with slanted strokes at their ends.",
  };
});

/** Long lines with hatching; in one picture they aren't parallel. */
export const hatched = visual("hatched", (rng) => {
  const right = rng.int(0, 2);
  return {
    prompt:
      "In two of these pictures the three long lines run exactly side by side. In which picture does one of them run askew?",
    choice: trio(right),
    rule: `In the ${SIDE[right]} picture the gap between two long lines gets clearly smaller towards one end. In the others the short strokes only make it look so.`,
    width: ROW,
    height: 206,
    body: tiles(206, (i) => {
      const turn = rng.int(-22, 22);
      const odd = i === right ? rng.int(0, 2) : -1;
      const lean = rng.pick([-8, 8]);
      const strokes = range(3)
        .map((k) => {
          const way = k % 2 ? 1 : -1;
          return at(
            0,
            (k - 1) * 46,
            line([-76, 0], [76, 0], { w: 4 }) +
              range(8)
                .map((s) => {
                  const x = -66 + s * 19;
                  return line([x - 6, way * 10], [x + 6, -way * 10], {
                    w: 2.5,
                  });
                })
                .join(""),
            k === odd ? lean : 0,
          );
        })
        .join("");
      return at(90, 103, strokes, turn);
    }),
    alt: "Three pictures, each with three long lines crossed by short slanted strokes.",
  };
});

/** Which mark is at the middle of the line? */
export const halfWay = visual("half-way", (rng) => {
  const [x0, x1] = [rng.int(40, 80), rng.int(400, 440)];
  const right = rng.int(0, 2);
  const step = rng.int(24, 28);
  const middle = (x0 + x1) / 2;
  const marks = range(3).map((i) => middle + (i - right) * step);
  const heavy = rng.next() < 0.5;
  const ring = (x: number, big: boolean) =>
    circle([x, 90], big ? 30 : 9, { f: "#fff", w: 4 });
  return {
    prompt:
      "The line runs from the centre of one circle to the centre of the other. Which mark is exactly halfway?",
    choice: fixedOptions(["Mark P", "Mark Q", "Mark R"], right),
    rule: `Measured from centre to centre, mark ${LETTERS[right]} is in the middle. The big circle makes it look off.`,
    width: 480,
    height: 160,
    body:
      line([x0, 90], [x1, 90], { w: 4 }) +
      ring(x0, heavy) +
      ring(x1, !heavy) +
      circle([x0, 90], 3, { f: INK }) +
      circle([x1, 90], 3, { f: INK }) +
      marks
        .map(
          (m, i) =>
            line([m, 76], [m, 104], { w: 4 }) + label(m, 126, LETTERS[i]!, 20),
        )
        .join(""),
    alt: "A level line between the centres of a large and a small circle, with three marks P, Q and R on it.",
  };
});

/** Which box holds the most dots? */
export const moreDots = visual("more-dots", (rng) => {
  const most = rng.int(14, 17);
  const right = rng.int(0, 2);
  const fewer = rng.shuffle([most - 2, most - 3]);
  const boxes = range(3).map((i) => {
    const n = i === right ? most : fewer[i < right ? i : i - 1]!;
    // The fullest box has the smallest dots.
    const r = i === right ? 5 : rng.int(7, 9);
    const dots: P[] = [];
    for (let t = 0; t < 900 && dots.length < n; t += 1) {
      const p: P = [rng.int(22, 158), rng.int(24, 166)];
      if (dots.every((d) => dist(d, p) > 25)) dots.push(p);
    }
    return { n, r, dots };
  });
  if (boxes.some((b) => b.dots.length < b.n)) return null;
  return {
    prompt: "Which box holds the most dots? Their size doesn't matter.",
    choice: trio(right),
    rule: `The boxes hold ${boxes.map((b) => b.n).join(", ")} dots. The ${SIDE[right]} one has the most, though its dots are the smallest.`,
    width: ROW,
    height: 190,
    body: tiles(190, (i) =>
      boxes[i]!.dots.map((d) => circle(d, boxes[i]!.r, { f: INK, w: 1 })).join(
        "",
      ),
    ),
    alt: "Three boxes of scattered black dots, with dots of different sizes.",
  };
});

/** Rings, one spiral or two? */
export const spirals = visual("spirals", (rng) => {
  const arms = rng.int(0, 2);
  const GAP = 24;
  const start = rng.int(0, 359);
  const way = rng.next() < 0.5 ? 1 : -1;
  const body =
    arms === 0
      ? range(5)
          .map((k) => circle([0, 0], 22 + k * GAP, { w: 6 }))
          .join("")
      : range(arms)
          .map((a) => {
            const turns = 4.6 / arms;
            return polyline(
              range(Math.round(turns * 60) + 1).map((k): P => {
                const t = k * 6;
                return spin(
                  [14 + (arms * GAP * t) / 360, 0],
                  start + (a * 360) / arms + way * t,
                );
              }),
              { w: 6 },
            );
          })
          .join("");
  return {
    prompt: "Follow the lines with your eyes. What is drawn here?",
    choice: fixedOptions(
      [
        "Only separate rings",
        "One single spiral",
        "Two spirals, one in the other",
      ],
      arms,
    ),
    rule: [
      "Every line comes back to where it started: these are separate rings.",
      "There is one line, with one end in the centre and one outside: a single spiral.",
      "There are two lines, each with an end near the centre and an end outside: two spirals.",
    ][arms]!,
    width: 300,
    height: 300,
    body: at(150, 150, body),
    alt: "Thick curved lines winding round a common centre.",
  };
});

/** Which corner is square? */
export const squareCorner = visual("square-corner", (rng) => {
  const right = rng.int(0, 2);
  const off = rng.shuffle([rng.int(77, 80), rng.int(100, 103)]);
  return {
    prompt:
      "Which of these corners is an exact right angle, like the corner of a sheet of paper?",
    choice: trio(right),
    rule: `The ${SIDE[right]} corner measures 90 degrees. The others measure ${off[0]} and ${off[1]}.`,
    width: ROW,
    height: 200,
    body: tiles(200, (i) => {
      const angle = i === right ? 90 : off[i < right ? i : i - 1]!;
      const from = rng.pick([20, 65, 110, 155, 200, 245, 290]) + rng.int(-9, 9);
      const [a, b] = [
        spin([rng.int(78, 98), 0], from),
        spin([rng.int(78, 98), 0], from + angle),
      ];
      const c: P = [90 - (a[0] + b[0]) / 2.6, 100 - (a[1] + b[1]) / 2.6];
      return polyline(
        [[c[0] + a[0], c[1] + a[1]], c, [c[0] + b[0], c[1] + b[1]]],
        { w: 5 },
      );
    }),
    alt: "Three pairs of lines that meet at a corner, each turned a different way.",
  };
});

/** Eleven signs that are easy to tell apart. */
const MORE = [
  ...SIGNS,
  "ring",
  "square",
  "triangle",
  "cross",
  "arrow",
  "flash",
] as const;
type More = (typeof MORE)[number];
function mark(name: More, c: P, r: number, turn = 0): string {
  const s = (points: [number, number][], f: string = INK) =>
    polygon(
      points.map(([x, y]): P => [x * r, y * r]),
      { f, w: 2.5 },
    );
  const body = (SIGNS as readonly string[]).includes(name)
    ? sign(name as Sign, [0, 0], r)
    : {
        ring: circle([0, 0], r * 0.85, { w: r * 0.36 }),
        square: s(
          [
            [-0.85, -0.85],
            [0.85, -0.85],
            [0.85, 0.85],
            [-0.85, 0.85],
          ],
          "#fff",
        ),
        triangle: s(
          [
            [0, -1.1],
            [1.05, 0.8],
            [-1.05, 0.8],
          ],
          "#fff",
        ),
        cross:
          line([-r * 0.8, -r * 0.8], [r * 0.8, r * 0.8], { w: r * 0.42 }) +
          line([r * 0.8, -r * 0.8], [-r * 0.8, r * 0.8], { w: r * 0.42 }),
        arrow: s([
          [0, -1.15],
          [0.85, -0.1],
          [0.3, -0.1],
          [0.3, 1],
          [-0.3, 1],
          [-0.3, -0.1],
          [-0.85, -0.1],
        ]),
        flash: s([
          [0.25, -1.2],
          [-0.75, 0.15],
          [-0.05, 0.15],
          [-0.3, 1.2],
          [0.75, -0.25],
          [0.05, -0.25],
        ]),
      }[name as Exclude<More, Sign>];
  return at(c[0], c[1], body, turn);
}

/** Places signs on a round plate without any touching. */
function plate(rng: Rng, names: readonly More[], radius: number) {
  const spots: { p: P; r: number }[] = [];
  for (let t = 0; t < 3_000 && spots.length < names.length; t += 1) {
    const r = rng.int(13, 23);
    const p = spin(
      [Math.sqrt(rng.next()) * (radius - r * 1.5), 0],
      rng.int(0, 359),
    );
    if (spots.every((s) => dist(s.p, p) > (s.r + r) * 1.4))
      spots.push({ p, r });
  }
  if (spots.length < names.length) return null;
  return scatter(
    names.map((name, i) => {
      const { p, r } = spots[i]!;
      return [p, mark(name, p, r, rng.int(-40, 40))];
    }),
  );
}

/** Two plates with exactly one sign in common. */
export const sharedSign = visual("shared-sign", (rng) => {
  const names = rng.shuffle(MORE);
  const shared = names[0]!;
  const a = [shared, ...names.slice(1, 6)];
  const b = [shared, ...names.slice(6, 11)];
  const [left, right] = [plate(rng, a, 112), plate(rng, b, 112)];
  if (!left || !right) return null;
  return {
    prompt:
      "Exactly one sign is on both plates. It may be bigger or turned on one of them. Which sign is it?",
    choice: shuffleOptions(rng, `The ${shared}`, [
      `The ${rng.pick(a.slice(1))}`,
      `The ${rng.pick(b.slice(1))}`,
    ]),
    rule: `The ${shared} is on both plates. Every other sign is on one plate only.`,
    width: 490,
    height: 250,
    body:
      at(123, 125, circle([0, 0], 116, { w: 4 }) + left) +
      at(367, 125, circle([0, 0], 116, { w: 4 }) + right),
    alt: "Two round plates side by side, each with six different black and white signs.",
  };
});

/** One sign was taken from the plate and the rest were mixed. */
export const takenAway = visual("taken-away", (rng) => {
  const names = rng.shuffle(MORE).slice(0, 8);
  const gone = names[0]!;
  const [before, after] = [
    plate(rng, rng.shuffle(names), 116),
    plate(rng, rng.shuffle(names.slice(1)), 116),
  ];
  if (!before || !after) return null;
  return {
    prompt:
      "Eight signs lay on the left plate. Someone took one away and shuffled the rest, which are now on the right plate. Which sign is gone?",
    choice: shuffleOptions(rng, `The ${gone}`, [
      `The ${names[1]}`,
      `The ${names[2]}`,
    ]),
    rule: `The ${gone} is on the left plate but not on the right one. The other seven are on both.`,
    width: 506,
    height: 256,
    body:
      at(126, 128, circle([0, 0], 120, { w: 4 }) + before) +
      at(380, 128, circle([0, 0], 120, { w: 4 }) + after),
    alt: "Two round plates side by side with black and white signs, eight on one and seven on the other.",
  };
});

/** Which piece completes the square? */
export const completeSquare = visual("complete-square", (rng) => {
  const N = 5;
  const piece = cluster(rng, rng.int(6, 8), N, N);
  const has = new Set(piece.map(key));
  const rest = range(N * N)
    .map((i): Cell => [i % N, Math.floor(i / N)])
    .filter((c) => !has.has(key(c)));
  // What is left hangs together, and the gap opens to the outside.
  const seen = new Set([key(rest[0]!)]);
  const stack = [rest[0]!];
  while (stack.length)
    for (const d of neighbours(stack.pop()!))
      if (
        !has.has(key(d)) &&
        rest.some((r) => key(r) === key(d)) &&
        !seen.has(key(d))
      ) {
        seen.add(key(d));
        stack.push(d);
      }
  if (seen.size < rest.length) return null;
  if (!piece.some((c) => c.includes(0) || c.includes(N - 1))) return null;
  const ways = (s: Cell[]) => range(4).map((q) => shapeKey(turned(s, q)));
  const flip = turned(piece, 0, true);
  if (ways(piece).includes(shapeKey(flip))) return null;
  // A near copy: one square has moved.
  const moved = piece.slice(0, -1);
  const extra = rng.pick(
    moved
      .flatMap(neighbours)
      .filter((c) => !moved.some((m) => key(m) === key(c))),
  );
  const near = [...moved, extra];
  if (ways(piece).includes(shapeKey(turned(near, 0)))) return null;
  if (ways(flip).includes(shapeKey(turned(near, 0)))) return null;
  const box = (s: Cell[]) =>
    Math.max(...turned(s, 0).flatMap((c) => [c[0], c[1]])) + 1;
  if ([piece, near].some((s) => box(s) > 5)) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const quarter = rng.int(1, 3);
  const options = [piece, flip, near].map((s) => turned(s, quarter));
  const draw = (cells: Cell[], s: number, fill: string) =>
    cells
      .map((c) =>
        rect(c[0] * s, c[1] * s, s, s, { f: fill, s: "#adadad", w: 1 }),
      )
      .join("") +
    outline(cells)
      .map(([a, b]) =>
        line([a[0] * s, a[1] * s], [b[0] * s, b[1] * s], { w: 4 }),
      )
      .join("");
  return {
    prompt:
      "Which piece completes the big square? You may turn the piece, but not flip it over.",
    choice: trio(right),
    rule: `Turned the right way, the ${SIDE[right]} piece fills the gap exactly. The others are a mirror image or have a square in the wrong place.`,
    width: ROW,
    height: 356,
    body:
      at(
        215,
        10,
        rect(0, 0, N * 34, N * 34, { w: 2, d: "6 6", s: GREY }) +
          draw(rest, 34, "#c9c9c9"),
      ) +
      tiles(
        160,
        (i) => {
          const s = options[order[i]!]!;
          const [w, h] = [
            Math.max(...s.map((c) => c[0])) + 1,
            Math.max(...s.map((c) => c[1])) + 1,
          ];
          return at(90 - w * 14, 80 - h * 14, draw(s, 28, "#f0f0f0"));
        },
        192,
      ),
    alt: "A big square with a gap in it, made of small grey squares. Below are three loose pieces.",
  };
});

/** Rows of signs; which reads the same from both ends? */
export const bothEnds = visual("both-ends", (rng) => {
  const COUNT = 11;
  const kinds = rng.shuffle(["ring", "cross", "triangle", "arrow"] as const);
  const make = (breaks: boolean) => {
    const half = range(6).map(() => rng.int(0, 3));
    const row = range(COUNT).map((i) => half[Math.min(i, COUNT - 1 - i)]!);
    // One sign is wrong, not too close to either end or to the middle.
    if (breaks) {
      const i = rng.pick([2, 3, 4, 6, 7, 8]);
      row[i] = (row[i]! + rng.int(1, 3)) % 4;
    }
    return row;
  };
  const right = rng.int(0, 2);
  const rows = range(3).map((i) => make(i !== right));
  if (rows.some((r) => new Set(r).size < 4)) return null;
  return {
    prompt:
      "Which row of signs is the same read from the left as read from the right?",
    choice: fixedOptions(
      ["The top row", "The second row", "The bottom row"],
      right,
    ),
    rule: `In the ${["top", "second", "bottom"][right]} row the first sign matches the last, the second matches the last but one, and so on. Each of the others has one pair that doesn't match.`,
    width: 520,
    height: 246,
    body: rows
      .map((row, r) =>
        at(
          0,
          r * 82,
          rect(6, 6, 508, 68, { r: 8, w: 2, s: GREY }) +
            row.map((v, i) => mark(kinds[v]!, [35 + i * 45, 40], 14)).join(""),
        ),
      )
      .join(""),
    alt: "Three rows of eleven signs: rings, crosses, triangles and arrows.",
  };
});
