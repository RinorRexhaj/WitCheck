/** Turning, mirroring, folding and fitting, and comparing amounts. */
import {
  at,
  circle,
  cluster,
  counts,
  head,
  INK,
  key,
  line,
  neighbours,
  outline,
  polygon,
  polyline,
  range,
  rect,
  ROW,
  shapeKey,
  shuffleOptions,
  SIDE,
  sign,
  SIGNS,
  squares,
  step,
  tiles,
  trio,
  turned,
  unkey,
  visual,
  type Cell,
  type P,
} from "./kit";

/** A stack of discs from the side; how many show from above? */
export const towerAbove = visual("tower-above", (rng) => {
  const COUNT = rng.int(6, 7);
  const widths = rng.shuffle(range(9).map((i) => i + 1)).slice(0, COUNT);
  let widest = 0;
  const seen = widths.filter((w) => {
    if (w <= widest) return false;
    widest = w;
    return true;
  }).length;
  if (seen < 2 || seen > 4) return null;
  return {
    prompt:
      "Round discs are stacked on one pole, seen here from the side. You look straight down on the stack from above. How many discs can you see?",
    choice: counts(rng, seen, "disc", "discs"),
    rule: `From above a disc shows only if it is wider than every disc over it. That is true for ${seen} of them.`,
    width: 420,
    height: COUNT * 34 + 40,
    body:
      widths
        .map((w, i) =>
          rect(210 - w * 20, 22 + i * 34, w * 40, 30, {
            f: i % 2 ? "#fff" : "#d6d6d6",
            r: 6,
          }),
        )
        .join("") + rect(204, 4, 12, 18, { f: INK, w: 1 }),
    alt: "A side view of a stack of discs of different widths, all centred on one pole.",
  };
});

/** Flat view of 3D points, seen from above in front. */
const iso = (x: number, y: number, z: number, s: number): P => [
  (x - y) * 0.866 * s,
  (x + y) * 0.5 * s - z * s,
];
const PIPS: Record<number, P[]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.25, 0.25],
    [0.75, 0.75],
  ],
  3: [
    [0.22, 0.22],
    [0.5, 0.5],
    [0.78, 0.78],
  ],
  4: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  5: [
    [0.22, 0.22],
    [0.78, 0.22],
    [0.5, 0.5],
    [0.22, 0.78],
    [0.78, 0.78],
  ],
  6: [
    [0.27, 0.2],
    [0.27, 0.5],
    [0.27, 0.8],
    [0.73, 0.2],
    [0.73, 0.5],
    [0.73, 0.8],
  ],
};

/** Three dice; one is a mirror image of the others' kind. */
export const mirrorDie = visual("mirror-die", (rng) => {
  // Which way 1, 2 and 3 run round their shared corner.
  const hand = (faces: number[]) =>
    ["1,2,3", "2,3,1", "3,1,2"].includes(faces.join()) ? 0 : 1;
  const die = (want: number): number[] => {
    for (;;) {
      const faces = rng.shuffle([1, 2, 3]);
      if (hand(faces) === want) return faces;
    }
  };
  const right = rng.int(0, 2);
  const kind = rng.int(0, 1);
  const dice = range(3).map((i) => die(i === right ? 1 - kind : kind));
  if (new Set(dice.map((d) => d.join())).size < 3) return null;
  const S = 74;
  const face = (
    corner: (u: number, v: number) => P,
    v: number,
    shade: string,
  ) =>
    polygon([corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)], {
      f: shade,
    }) +
    PIPS[v]!.map(([a, b]) =>
      polygon(
        range(16).map((i) => {
          const t = (i / 16) * Math.PI * 2;
          return corner(a + 0.1 * Math.cos(t), b + 0.1 * Math.sin(t));
        }),
        { f: INK, w: 1 },
      ),
    ).join("");
  return {
    prompt:
      "Two of these dice are exactly alike, only turned. The third is made as a mirror image of them. Which one is it?",
    choice: trio(right),
    rule: `Go round the corner where the three sides meet, from 1 to 2 to 3. On the ${SIDE[right]} die that goes the other way round.`,
    width: ROW,
    height: 220,
    body: tiles(220, (i) => {
      const [top, front, side] = dice[i]!;
      return at(
        90,
        112,
        face((u, v) => iso(u, v, 1, S), top!, "#fff") +
          // Every side is drawn the same way round their shared corner, so
          // turning a die never changes how its spots lie.
          face((u, v) => iso(1 - u, 1, 1 - v, S), front!, "#ededed") +
          face((u, v) => iso(1, 1 - u, 1 - v, S), side!, "#dadada"),
      );
    }),
    alt: "Three dice, each showing three sides that meet at a corner.",
  };
});

const SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "5": "afgcd",
  "8": "abcdefg",
};
/** A digital clock in a mirror. */
export const mirrorClock = visual("mirror-clock", (rng) => {
  const flip: Record<string, string> = { "2": "5", "5": "2" };
  const digits = range(4).map(() => rng.pick(["0", "1", "2", "5", "8"]));
  const valid = (d: string[]) =>
    Number(d[0]! + d[1]!) < 24 && Number(d[2]! + d[3]!) < 60;
  const show = (d: string[]) => `${d[0]}${d[1]}:${d[2]}${d[3]}`;
  const looks = [...digits].reverse().map((d) => flip[d] ?? d);
  const swapped = digits.map((d) => flip[d] ?? d);
  const reversed = [...digits].reverse();
  const wrong = [looks, swapped, reversed].filter(valid).map(show);
  const real = show(digits);
  const others = [...new Set(wrong)].filter((w) => w !== real);
  if (!valid(digits) || !valid(looks) || others.length < 2) return null;
  if (!others.includes(show(looks))) return null;
  const bars: Record<string, [P, P]> = {
    a: [
      [6, 0],
      [50, 0],
    ],
    b: [
      [56, 6],
      [56, 46],
    ],
    c: [
      [56, 58],
      [56, 98],
    ],
    d: [
      [6, 104],
      [50, 104],
    ],
    e: [
      [0, 58],
      [0, 98],
    ],
    f: [
      [0, 6],
      [0, 46],
    ],
    g: [
      [6, 52],
      [50, 52],
    ],
  };
  // Drawn as it really is, then mirrored point by point.
  const MID = 210;
  const m = ([x, y]: P, dx: number): P => [2 * MID - (x + dx), y + 58];
  const body = digits
    .map((d, i) =>
      [...SEGMENTS[d]!]
        .map((s) =>
          line(
            m(bars[s]![0], 45 + i * 80 + (i > 1 ? 34 : 0)),
            m(bars[s]![1], 45 + i * 80 + (i > 1 ? 34 : 0)),
            { w: 11 },
          ),
        )
        .join(""),
    )
    .join("");
  return {
    prompt:
      "You see a digital clock in a mirror. What time does the real clock show?",
    choice: shuffleOptions(rng, real, [
      show(looks),
      others.find((o) => o !== show(looks))!,
    ]),
    rule: `A mirror swaps left and right: the digits run the other way, and a 2 looks like a 5. The clock really shows ${real}.`,
    width: 420,
    height: 220,
    body:
      rect(8, 8, 404, 204, { r: 22, w: 6 }) +
      rect(22, 22, 376, 176, { r: 12, w: 2, s: "#9a9a9a" }) +
      body +
      circle([MID, 92], 6, { f: INK }) +
      circle([MID, 130], 6, { f: INK }),
    alt: "A framed mirror with the reflection of a digital clock in it.",
  };
});

type Voxel = readonly [number, number, number];
const vkey = (v: Voxel) => v.join();
/** Little cubes drawn from behind to front, so near ones cover far ones. */
function drawCubes(cubes: readonly Voxel[], s: number): string {
  return [...cubes]
    .sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))
    .map(([x, y, z]) => {
      const p = (a: number, b: number, c: number) =>
        iso(x + a, y + b, z + c, s);
      const w = 2;
      return (
        polygon([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], {
          f: "#fff",
          w,
        }) +
        polygon([p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)], {
          f: "#e3e3e3",
          w,
        }) +
        polygon([p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)], {
          f: "#bdbdbd",
          w,
        })
      );
    })
    .join("");
}

/** A block, and the same block with one little cube taken out. */
export const paintCubes = visual("paint-cubes", (rng) => {
  const [a, b, c] = rng.pick([
    [3, 2, 2],
    [2, 3, 2],
    [3, 3, 2],
    [3, 2, 3],
    [2, 3, 3],
  ] as const);
  const block = range(a * b * c).map((i): Voxel => [
    i % a,
    Math.floor(i / a) % b,
    Math.floor(i / (a * b)),
  ]);
  const faces = (cubes: readonly Voxel[]) => {
    const has = new Set(cubes.map(vkey));
    return cubes.reduce(
      (sum, [x, y, z]) =>
        sum +
        (
          [
            [1, 0, 0],
            [-1, 0, 0],
            [0, 1, 0],
            [0, -1, 0],
            [0, 0, 1],
            [0, 0, -1],
          ] as Voxel[]
        ).filter((d) => !has.has(vkey([x + d[0], y + d[1], z + d[2]]))).length,
      0,
    );
  };
  const without = (v: Voxel) => block.filter((u) => vkey(u) !== vkey(v));
  const total = faces(block);
  // Cubes whose gap can be seen: on top, at the front or on the right.
  const seen = block.filter(
    ([x, y, z]) => z === c - 1 && (x === a - 1 || y === b - 1),
  );
  const corner = rng.shuffle(seen.filter((v) => faces(without(v)) === total));
  const more = rng.shuffle(seen.filter((v) => faces(without(v)) > total));
  if (!corner.length || !more.length) return null;
  const shapes = [without(more[0]!), block, without(corner[0]!)];
  const sums = shapes.map(faces);
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const S = 34;
  return {
    prompt:
      "Each shape is painted all over, also underneath and inside the gaps. Which one needs the most paint?",
    choice: trio(right),
    rule: `Count the little square sides: ${order.map((i) => sums[i]).join(", ")}. Taking out a corner cube changes nothing, but taking one out of an edge adds new sides.`,
    width: ROW,
    height: 210,
    body: tiles(210, (i) =>
      at(
        90 - ((a - b) * 0.866 * S) / 2,
        108 - (((a + b) / 2 - c) * S) / 2,
        drawCubes(shapes[order[i]!]!, S),
      ),
    ),
    alt: "Three blocks built from little cubes: one whole, and two with a cube missing.",
  };
});

/** How many cubes are in the pile? */
export const countCubes = visual("count-cubes", (rng) => {
  const heights = range(9).map(() => rng.int(0, 3));
  const at3 = (x: number, y: number) => heights[x + 3 * y] ?? 0;
  for (let x = 0; x < 3; x += 1)
    for (let y = 0; y < 3; y += 1) {
      // Lower towards the viewer, so no cube can hide a gap.
      if (x < 2 && at3(x + 1, y) > at3(x, y)) return null;
      if (y < 2 && at3(x, y + 1) > at3(x, y)) return null;
    }
  const total = heights.reduce((s, v) => s + v, 0);
  if (total < 7 || total > 12 || at3(0, 0) < 2) return null;
  const cubes = range(9).flatMap((i) =>
    range(heights[i]!).map((z): Voxel => [i % 3, Math.floor(i / 3), z]),
  );
  return {
    prompt:
      "These cubes are stacked in the corner of a room, with no gaps behind or underneath. How many cubes are there?",
    choice: counts(rng, total, "cube", "cubes"),
    rule: `Count each column from the floor up: ${total} cubes, some of them hidden.`,
    width: 400,
    height: 350,
    body: at(
      200,
      188,
      line(iso(0, 0, 0, 50), iso(3.4, 0, 0, 50), { w: 2 }) +
        line(iso(0, 0, 0, 50), iso(0, 3.4, 0, 50), { w: 2 }) +
        line(iso(0, 0, 0, 50), iso(0, 0, 3.5, 50), { w: 2 }) +
        drawCubes(cubes, 50),
    ),
    alt: "Cubes stacked in the corner of a room, seen from above in front.",
  };
});

/** A table from above; whose fork is on their left? */
export const fork = visual("fork", (rng) => {
  const seats = rng.shuffle([0, 1, 2, 3]).slice(0, 3);
  const right = rng.int(0, 2);
  const names = [
    "The one at the bottom",
    "The one on the left side",
    "The one at the top",
    "The one on the right side",
  ];
  // Drawn for the seat at the bottom, facing up; the others are turned.
  const place = (ok: boolean) => {
    const f = ok ? -50 : 50;
    const prongs = [-7, 0, 7]
      .map((d) => line([f + d, -18], [f + d, -1], { w: 3 }))
      .join("");
    return (
      circle([0, 0], 30, { f: "#fff" }) +
      circle([0, 0], 19, { w: 1.5 }) +
      prongs +
      line([f - 7, 0], [f + 7, 0], { w: 3 }) +
      line([f, 0], [f, 24], { w: 4 }) +
      polygon(
        [
          [-f - 4, 24],
          [-f - 4, -18],
          [-f + 4, -10],
          [-f + 4, 24],
        ],
        { f: INK, w: 2 },
      )
    );
  };
  const person =
    circle([0, 92], 20, { f: "#bdbdbd" }) +
    polygon(
      [
        [-6, 74],
        [6, 74],
        [0, 64],
      ],
      { f: "#bdbdbd" },
    );
  return {
    prompt:
      "The fork belongs on your left when you sit at the table. Three people sit round this table, seen from above, facing the middle. Whose fork is in the right place?",
    choice: shuffleOptions(rng, names[seats[right]!]!, [
      names[seats[(right + 1) % 3]!]!,
      names[seats[(right + 2) % 3]!]!,
    ]),
    rule: `Turn the picture so each person sits at the bottom. Only for "${names[seats[right]!]!.toLowerCase()}" is the fork on the person's own left.`,
    width: 460,
    height: 460,
    body:
      rect(70, 70, 320, 320, { f: "#f4f4f4", r: 18, w: 4 }) +
      seats
        .map((s, i) =>
          at(230, 230, at(0, 112, place(i === right) + person), s * 90),
        )
        .join(""),
    alt: "A square table from above with three people, each with a plate, a three-pronged fork and a knife.",
  };
});

/** Outline of squares as drawn lines, centred in a box. */
function drawShape(
  cells: readonly Cell[],
  size: number,
  centre: P,
  fill = "#c9c9c9",
): string {
  const w = Math.max(...cells.map((c) => c[0])) + 1;
  const h = Math.max(...cells.map((c) => c[1])) + 1;
  const p = ([x, y]: P): P => [
    centre[0] + (x - w / 2) * size,
    centre[1] + (y - h / 2) * size,
  ];
  return (
    cells
      .map((c) => {
        const [x, y] = p(c);
        return rect(x, y, size, size, { f: fill, s: fill, w: 1 });
      })
      .join("") +
    outline(cells)
      .map(([a, b]) => line(p(a), p(b), { w: 4 }))
      .join("")
  );
}

/** Three copies of a shape; one was flipped over. */
export const flipped = visual("flipped", (rng) => {
  const shape = cluster(rng, rng.int(6, 7), 4, 4);
  const turns = range(4).map((q) => shapeKey(turned(shape, q)));
  const flips = range(4).map((q) => shapeKey(turned(shape, q, true)));
  if (flips.some((f) => turns.includes(f)) || new Set(turns).size < 4)
    return null;
  const right = rng.int(0, 2);
  const angles = rng.shuffle([
    rng.int(-25, 25),
    rng.int(65, 115),
    rng.int(155, 290),
  ]);
  const centred = (cells: Cell[]) => drawShape(turned(cells, 0), 30, [0, 0]);
  const flat = shape.map(([x, y]): Cell => [-x, y]);
  return {
    prompt:
      "The same piece was drawn three times. Two copies were only turned. Which one was also flipped over?",
    choice: trio(right),
    rule: `The ${SIDE[right]} piece can't be turned to match the others without flipping it over.`,
    width: ROW,
    height: 200,
    body: tiles(200, (i) =>
      at(90, 100, centred(i === right ? flat : shape), angles[i]),
    ),
    alt: "Three grey pieces made of squares, each turned a different way.",
  };
});

/** Two holes in an unfolded sheet, and three possible folds. */
export const foldLine = visual("fold-line", (rng) => {
  type Fold = { name: string; flip: (p: P) => P; ends: [P, P] };
  const N = 6;
  const folds: Fold[] = [
    {
      name: "upright",
      flip: ([x, y]) => [N - x, y],
      ends: [
        [N / 2, 0],
        [N / 2, N],
      ],
    },
    {
      name: "level",
      flip: ([x, y]) => [x, N - y],
      ends: [
        [0, N / 2],
        [N, N / 2],
      ],
    },
    {
      name: "falling",
      flip: ([x, y]) => [y, x],
      ends: [
        [0, 0],
        [N, N],
      ],
    },
    {
      name: "rising",
      flip: ([x, y]) => [N - y, N - x],
      ends: [
        [0, N],
        [N, 0],
      ],
    },
  ];
  const [real, ...rest] = rng.shuffle(folds);
  const punched = range(2).map((): P => [rng.int(1, 5), rng.int(1, 5)]);
  const holes = punched.flatMap((p) => [p, real!.flip(p)]);
  if (new Set(holes.map(key)).size < 4) return null;
  const fits = (f: Fold) => {
    const set = new Set(holes.map(key));
    return holes.every((p) => set.has(key(f.flip(p))));
  };
  if (rest.some(fits)) return null;
  const right = rng.int(0, 2);
  const shown = range(3).map((i) =>
    i === right ? real! : rest[i < right ? i : i - 1]!,
  );
  const S = 25;
  return {
    prompt:
      "A square sheet was folded once. Then two holes were punched through both layers. Opened out, it has these four holes. Along which dashed line was it folded?",
    choice: trio(right),
    rule: `Only across the line in the ${SIDE[right]} picture does every hole land on another hole.`,
    width: ROW,
    height: 190,
    body: tiles(190, (i) => {
      const f = shown[i]!;
      const p = ([x, y]: P): P => [15 + x * S, 20 + y * S];
      return (
        rect(15, 20, N * S, N * S, { f: "#f4f4f4" }) +
        line(p(f.ends[0]), p(f.ends[1]), { w: 3, d: "8 8" }) +
        holes.map((h) => circle(p(h), 8, { f: INK, w: 1 })).join("")
      );
    }),
    alt: "The same square sheet with four black holes, drawn three times with a different dashed line.",
  };
});

/** An unfolded cube; which sign ends up opposite the star? */
export const net = visual("net", (rng) => {
  const cells = cluster(rng, 6, 5, 5);
  if (cells.length < 6) return null;
  // Roll a cube over the net: each square is printed by one side of it.
  type Sides = {
    down: number;
    up: number;
    n: number;
    s: number;
    e: number;
    w: number;
  };
  const roll = (c: Sides, d: number): Sides =>
    [
      { down: c.n, up: c.s, n: c.up, s: c.down, e: c.e, w: c.w },
      { down: c.e, up: c.w, e: c.up, w: c.down, n: c.n, s: c.s },
      { down: c.s, up: c.n, s: c.up, n: c.down, e: c.e, w: c.w },
      { down: c.w, up: c.e, w: c.up, e: c.down, n: c.n, s: c.s },
    ][d]!;
  const has = new Set(cells.map(key));
  const print = new Map<string, number>();
  const visit = (c: Cell, cube: Sides) => {
    print.set(key(c), cube.down);
    for (const d of range(4)) {
      const next = step(c, d);
      if (has.has(key(next)) && !print.has(key(next)))
        visit(next, roll(cube, d));
    }
  };
  visit(cells[0]!, { down: 0, up: 5, n: 1, s: 4, e: 2, w: 3 });
  if (new Set(print.values()).size < 6) return null;
  const opposite = (f: number) => 5 - f;
  const star = rng.pick(cells);
  const target = cells.find(
    (c) => print.get(key(c)) === opposite(print.get(key(star))!),
  )!;
  // Not simply two along in a straight row.
  if (star[0] === target[0] || star[1] === target[1]) return null;
  const others = rng.shuffle(cells.filter((c) => c !== star && c !== target));
  const names = rng.shuffle(SIGNS.filter((s) => s !== "star"));
  const named = new Map([
    [key(star), "star" as const],
    [key(target), names[0]!],
    ...others.slice(0, 3).map((c, i) => [key(c), names[i + 1]!] as const),
  ]);
  const flat = turned(cells, 0);
  const x0 = Math.min(...cells.map((c) => c[0]));
  const y0 = Math.min(...cells.map((c) => c[1]));
  const [w, h] = [
    Math.max(...flat.map((c) => c[0])) + 1,
    Math.max(...flat.map((c) => c[1])) + 1,
  ];
  const S = 70;
  return {
    prompt:
      "Fold this flat shape up into a cube, with the signs outside. Which sign ends up on the side opposite the star?",
    choice: shuffleOptions(rng, `The ${names[0]}`, [
      `The ${names[1]}`,
      `The ${names[2]}`,
    ]),
    rule: `When the cube is folded, the ${names[0]} and the star never share an edge: they are on opposite sides.`,
    width: w * S + 16,
    height: h * S + 16,
    body: cells
      .map((c) => {
        const [x, y] = [8 + (c[0] - x0) * S, 8 + (c[1] - y0) * S];
        const s = named.get(key(c));
        return (
          rect(x, y, S, S, { f: "#fff" }) +
          (s ? sign(s, [x + S / 2, y + S / 2], 19) : "")
        );
      })
      .join(""),
    alt: "Six joined squares that fold into a cube. Five of them carry a sign, one of them the star.",
  };
});

/** Which line cuts the shape into two equal pieces? */
export const halves = visual("halves", (rng) => {
  const shape = cluster(rng, rng.pick([8, 10]), 5, 5);
  const size = shape.length / 2;
  const has = new Set(shape.map(key));
  const joined = (cells: Cell[]) => {
    const set = new Set(cells.map(key));
    const seen = new Set([key(cells[0]!)]);
    const stack = [cells[0]!];
    while (stack.length)
      for (const d of neighbours(stack.pop()!))
        if (set.has(key(d)) && !seen.has(key(d))) {
          seen.add(key(d));
          stack.push(d);
        }
    return seen.size === cells.length;
  };
  const norm = (cells: Cell[]) =>
    [false, true]
      .flatMap((f) => range(4).map((q) => shapeKey(turned(cells, q, f))))
      .sort()[0]!;
  // Every way to split it into two joined pieces of the same size.
  const splits = new Map<string, boolean>();
  for (let mask = 1; mask < 2 ** shape.length; mask += 2) {
    const a = shape.filter((_, i) => (mask >> i) & 1);
    if (a.length !== size) continue;
    const b = shape.filter((_, i) => !((mask >> i) & 1));
    if (joined(a) && joined(b))
      splits.set(a.map(key).join(" "), norm(a) === norm(b));
  }
  const good = [...splits].filter(([, v]) => v).map(([k]) => k);
  const bad = [...splits].filter(([, v]) => !v).map(([k]) => k);
  if (good.length < 1 || good.length > 2 || bad.length < 3) return null;
  const right = rng.int(0, 2);
  const wrong = rng.shuffle(bad);
  const cuts = range(3).map((i) => (i === right ? rng.pick(good) : wrong[i]!));
  const x0 = Math.min(...shape.map((c) => c[0]));
  const y0 = Math.min(...shape.map((c) => c[1]));
  const [w, h] = [
    Math.max(...shape.map((c) => c[0])) - x0 + 1,
    Math.max(...shape.map((c) => c[1])) - y0 + 1,
  ];
  const S = 32;
  return {
    prompt:
      "Which thick dashed line cuts this shape into two pieces of exactly the same shape? One piece may be turned or flipped to match.",
    choice: trio(right),
    rule: `The two pieces in the ${SIDE[right]} picture match exactly. In the others they are the same size but not the same shape.`,
    width: ROW,
    height: 196,
    body: tiles(196, (i) => {
      const first = cuts[i]!.split(" ").map(unkey);
      const p = ([x, y]: P): P => [
        90 + (x - x0 - w / 2) * S,
        98 + (y - y0 - h / 2) * S,
      ];
      const seam = outline(first).filter(([a, b]) => {
        // Between the pieces: both sides of the edge belong to the shape.
        const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const level = a[1] === b[1];
        const sides: Cell[] = level
          ? [
              [Math.floor(mid[0]), mid[1] - 1],
              [Math.floor(mid[0]), mid[1]],
            ]
          : [
              [mid[0] - 1, Math.floor(mid[1])],
              [mid[0], Math.floor(mid[1])],
            ];
        return sides.every((c) => has.has(key(c)));
      });
      return (
        shape
          .map((c) => {
            const [x, y] = p(c);
            return rect(x, y, S, S, { f: "#e6e6e6", s: "#bdbdbd", w: 1 });
          })
          .join("") +
        outline(shape)
          .map(([a, b]) => line(p(a), p(b), { w: 3 }))
          .join("") +
        seam.map(([a, b]) => line(p(a), p(b), { w: 6, d: "7 8" })).join("")
      );
    }),
    alt: "The same shape made of squares, drawn three times, each with a different thick dashed line through it.",
  };
});

/** A skyline, and the lid that closes it. */
export const lid = visual("lid", (rng) => {
  const heights = range(6).map(() => rng.int(1, 5));
  const teeth = heights.map((v) => 6 - v);
  const near = [...teeth];
  const k = rng.int(0, 4);
  [near[k], near[k + 1]] = [near[k + 1]!, near[k]!];
  const options = [
    teeth,
    rng.next() < 0.5 ? heights : [...teeth].reverse(),
    near,
  ];
  if (new Set(options.map(String)).size < 3) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const steps = (values: number[], s: number, down: boolean): P[] => {
    const end = values.length * s;
    const y = (v: number) => (down ? v * s : -v * s);
    return [
      [0, down ? -s : 0],
      ...values.flatMap((v, i): P[] => [
        [i * s, y(v)],
        [(i + 1) * s, y(v)],
      ]),
      [end, down ? -s : 0],
    ];
  };
  return {
    prompt:
      "Which lid can be lowered onto this skyline so that no gap is left?",
    choice: trio(right),
    rule: `Where a tower is low, the lid needs a long tooth. Only the ${SIDE[right]} lid fits at all six towers.`,
    width: ROW,
    height: 372,
    body:
      at(204, 172, polygon(steps(heights, 32, false), { f: "#c9c9c9" })) +
      tiles(
        176,
        (i) =>
          at(
            24,
            40,
            polygon(steps(options[order[i]!]!, 22, true), { f: "#fff" }),
          ),
        192,
      ),
    alt: "A grey skyline of six towers. Below it are three lids with teeth of different lengths hanging down.",
  };
});

/** A folded sheet with holes; what does it look like opened? */
export const punch = visual("punch", (rng) => {
  // Folded over the line x = 0, then over y = 0: a quarter sheet, 3 by 3.
  const spots = rng
    .shuffle(range(9).map((i): P => [0.5 + (i % 3), 0.5 + Math.floor(i / 3)]))
    .slice(0, 2);
  const mirror = ([x, y]: P): P[] => [
    [x, y],
    [-x, y],
    [x, -y],
    [-x, -y],
  ];
  const slide = ([x, y]: P): P[] => [
    [x, y],
    [x - 3, y],
    [x, y - 3],
    [x - 3, y - 3],
  ];
  const half = ([x, y]: P): P[] => [
    [x, y],
    [-x, y],
    [x, y - 3],
    [-x, y - 3],
  ];
  const options = [mirror, slide, half].map((f) => spots.flatMap(f));
  const names = options.map((o) => o.map(key).sort().join(" "));
  if (new Set(names).size < 3) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const S = 26;
  const sheet = (x: number, y: number, w: number, h: number, f = "#f4f4f4") =>
    rect(x, y, w, h, { f });
  const top =
    sheet(60, 22, 6 * S, 6 * S) +
    line([60 + 3 * S, 22], [60 + 3 * S, 22 + 6 * S], { d: "8 8", w: 2 }) +
    head([236, 100], [262, 100], 16) +
    sheet(286, 22, 3 * S, 6 * S) +
    line([286, 22 + 3 * S], [286 + 3 * S, 22 + 3 * S], { d: "8 8", w: 2 }) +
    head([384, 100], [410, 100], 16) +
    sheet(440, 22 + 3 * S, 3 * S, 3 * S) +
    spots
      .map(([x, y]) =>
        circle([440 + x * S, 22 + (3 + y) * S], 8, { f: INK, w: 1 }),
      )
      .join("");
  return {
    prompt:
      "A sheet is folded in half from left to right, then in half from top to bottom. Two holes are punched through all the layers. What does it look like opened out?",
    choice: trio(right),
    rule: `Every fold makes a mirror image, so the holes mirror across both folds, as in the ${SIDE[right]} picture.`,
    width: ROW,
    height: 396,
    body:
      top +
      tiles(
        188,
        (i) =>
          sheet(12, 16, 6 * S, 6 * S) +
          options[order[i]!]!.map(([x, y]) =>
            circle([12 + (3 + x) * S, 16 + (3 + y) * S], 8, { f: INK, w: 1 }),
          ).join(""),
        204,
      ),
    alt: "A square sheet folded twice into a quarter, with two black holes punched in it. Below are three opened sheets with eight holes.",
  };
});

/** Olives on a pizza; which cut is fair? */
export const fairCut = visual("fair-cut", (rng) => {
  const COUNT = rng.pick([8, 10]);
  const olives = range(COUNT).map(() => ({
    a: rng.int(0, 359),
    r: rng.int(26, 66),
  }));
  const spot = (o: { a: number; r: number }): P => [
    o.r * Math.cos((o.a * Math.PI) / 180),
    o.r * Math.sin((o.a * Math.PI) / 180),
  ];
  const points = olives.map(spot);
  const apart = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (points.some((a, i) => points.some((b, j) => j > i && apart(a, b) < 21)))
    return null;
  const cuts = rng
    .shuffle([0, 30, 60, 90, 120, 150])
    .slice(0, 3)
    .map((c) => c + rng.int(-8, 8));
  const side = (p: P, c: number) =>
    p[0] * Math.sin((c * Math.PI) / 180) - p[1] * Math.cos((c * Math.PI) / 180);
  if (points.some((p) => cuts.some((c) => Math.abs(side(p, c)) < 12)))
    return null;
  const split = cuts.map((c) => points.filter((p) => side(p, c) > 0).length);
  const fair = split.filter((v) => v === COUNT / 2).length;
  if (fair !== 1 || split.some((v) => Math.abs(v - COUNT / 2) > 1)) return null;
  const right = split.indexOf(COUNT / 2);
  return {
    prompt:
      "The same pizza, cut in three ways. Which cut leaves the same number of olives on both halves?",
    choice: trio(right),
    rule: `The ${SIDE[right]} cut leaves ${COUNT / 2} olives on each side. The others leave one more on one side.`,
    width: ROW,
    height: 196,
    body: tiles(196, (i) => {
      const a = (cuts[i]! * Math.PI) / 180;
      const e: P = [92 * Math.cos(a), 92 * Math.sin(a)];
      return at(
        90,
        98,
        circle([0, 0], 82, { f: "#f4f4f4", w: 4 }) +
          points.map((p) => circle(p, 7, { f: INK, w: 1 })).join("") +
          line([-e[0] * 0.94, -e[1] * 0.94], [e[0] * 0.94, e[1] * 0.94], {
            w: 3,
            d: "9 7",
          }),
      );
    }),
    alt: "The same round pizza with black olives, drawn three times with a different dashed cut through its centre.",
  };
});

type Part = { c: Cell; half: number }; // half: -1 whole, 0–3 which triangle
const partArea = (parts: Part[]) =>
  parts.reduce((s, p) => s + (p.half < 0 ? 2 : 1), 0); // in half squares
function drawParts(parts: Part[], x: number, y: number, s: number, f: string) {
  return parts
    .map(({ c, half }) => {
      const corners: P[] = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ].map(([a, b]): P => [x + (c[0] + a!) * s, y + (c[1] + b!) * s]);
      return polygon(
        half < 0 ? corners : corners.filter((_, i) => i !== half),
        { f, s: f, w: 1 },
      );
    })
    .join("");
}

/** Flags of whole and half squares; which is more than half dark? */
export const halfDark = visual("half-dark", (rng) => {
  const N = 4;
  const flag = (target: number): Part[] | null => {
    const cells = rng.shuffle(
      range(N * N).map((i): Cell => [i % N, Math.floor(i / N)]),
    );
    const halvesCount = rng.int(3, 8);
    const whole = (target - halvesCount) / 2;
    if (!Number.isInteger(whole) || whole < 2 || whole + halvesCount > 15)
      return null;
    return cells
      .slice(0, whole + halvesCount)
      .map((c, i) => ({ c, half: i < whole ? -1 : rng.int(0, 3) }));
  };
  // Half of sixteen squares is sixteen half squares.
  const wanted = rng.shuffle([rng.int(18, 20), 16, rng.int(13, 15)]);
  const flags = wanted.map(flag);
  if (flags.some((f) => !f)) return null;
  const areas = flags.map((f) => partArea(f!));
  const right = areas.findIndex((a) => a > 16);
  const S = 38;
  return {
    prompt: "Which of these flags is more than half dark?",
    choice: trio(right),
    rule: `Of 16 squares, ${areas.map((a) => a / 2).join(", ")} are dark, counting two half squares as one. Only the ${SIDE[right]} flag has more than 8.`,
    width: ROW,
    height: 180,
    body: tiles(
      180,
      (i) =>
        squares(14, 14, N, N, S, "#cfcfcf") +
        drawParts(flags[i]!, 14, 14, S, "#3d3d3d") +
        rect(14, 14, N * S, N * S),
    ),
    alt: "Three square flags on four by four squared paper, filled in with dark squares and half squares.",
  };
});

/** Lawns on squared paper; which is smallest? */
export const lawn = visual("lawn", (rng) => {
  const [COLS, ROWS, S] = [5, 5, 32];
  const make = (whole: number, extra: number): Part[] | null => {
    const cells = cluster(rng, whole, COLS, ROWS);
    if (cells.length < whole) return null;
    const has = new Set(cells.map(key));
    const parts: Part[] = cells.map((c) => ({ c, half: -1 }));
    const around = rng.shuffle(
      range(COLS * ROWS)
        .map((i): Cell => [i % COLS, Math.floor(i / COLS)])
        .filter((c) => !has.has(key(c))),
    );
    for (const c of around) {
      if (parts.length === whole + extra) break;
      const d = range(4).find((k) => has.has(key(step(c, k))));
      if (d === undefined) continue;
      // Cut off a corner that isn't on the side touching the lawn.
      parts.push({
        c,
        half: rng.pick(
          [
            [2, 3],
            [0, 3],
            [0, 1],
            [1, 2],
          ][d]!,
        ),
      });
    }
    return parts.length === whole + extra ? parts : null;
  };
  const right = rng.int(0, 2);
  const base = rng.int(6, 8);
  const plans = [
    [base, rng.pick([0, 1])],
    [base - 3, rng.pick([5, 6])],
    [base - 1, rng.pick([3, 4])],
  ].map(([w, h]) => make(w!, h!));
  if (plans.some((p) => !p)) return null;
  const sorted = [...plans].sort((a, b) => partArea(a!) - partArea(b!));
  const areas = sorted.map((p) => partArea(p!));
  if (areas[1]! - areas[0]! < 2 || areas[1]! - areas[0]! > 3) return null;
  const others = rng.shuffle(sorted.slice(1));
  const shown = range(3).map((i) =>
    i === right ? sorted[0]! : others[i < right ? i : i - 1]!,
  );
  return {
    prompt: "Which of these lawns has the least grass?",
    choice: trio(right),
    rule: `The lawns cover ${shown.map((p) => partArea(p!) / 2).join(", ")} squares, counting two half squares as one.`,
    width: ROW,
    height: 188,
    body: tiles(
      188,
      (i) =>
        drawParts(shown[i]!, 10, 14, S, "#8f8f8f") +
        squares(10, 14, COLS, ROWS, S, "#c4c4c4"),
    ),
    alt: "Three grey shapes on squared paper, made of whole and half squares.",
  };
});

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** A line across a field of dots; how many does it touch? */
export const dotsOnLine = visual("dots-on-line", (rng) => {
  const [COLS, ROWS, S] = [8, 6, 52];
  const points: Cell[] = [[rng.int(0, COLS - 1), rng.int(0, ROWS - 1)]];
  let touched = 1;
  while (points.length < 5) {
    const a = points.at(-1)!;
    const b: Cell = [rng.int(0, COLS - 1), rng.int(0, ROWS - 1)];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    if (Math.abs(dx) + Math.abs(dy) < 3) return null;
    touched += gcd(dx, dy);
    points.push(b);
  }
  // Counted again, dot by dot, from the finished line.
  const on = range(COLS * ROWS).filter((i) => {
    const p: Cell = [i % COLS, Math.floor(i / COLS)];
    return points.slice(1).some((b, k) => {
      const a = points[k]!;
      const cross =
        (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      const dot = (p[0] - a[0]) * (p[0] - b[0]) + (p[1] - a[1]) * (p[1] - b[1]);
      return cross === 0 && dot <= 0;
    });
  }).length;
  if (on !== touched || on < 8 || on > 12) return null;
  // No near misses: every other dot is clearly off the line.
  const near = range(COLS * ROWS).some((i) => {
    const p: P = [i % COLS, Math.floor(i / COLS)];
    return points.slice(1).some((b, k) => {
      const a = points[k]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const away =
        Math.abs(
          (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]),
        ) / len;
      const dot = (p[0] - a[0]) * (p[0] - b[0]) + (p[1] - a[1]) * (p[1] - b[1]);
      return dot < 0 && away > 0 && away < 0.3;
    });
  });
  if (near) return null;
  const spot = ([x, y]: P): P => [24 + x * S, 24 + y * S];
  return {
    prompt:
      "How many dots does the line touch? Count the ones at its corners and ends, and the ones it passes straight over.",
    choice: counts(rng, on, "dot", "dots"),
    rule: `The line touches ${on} dots, with its ends and corners.`,
    width: (COLS - 1) * S + 48,
    height: (ROWS - 1) * S + 48,
    body:
      polyline(points.map(spot), { w: 4, s: "#8f8f8f" }) +
      range(COLS * ROWS)
        .map((i) =>
          circle(spot([i % COLS, Math.floor(i / COLS)]), 7, { f: INK, w: 1 }),
        )
        .join(""),
    alt: "A field of black dots in even rows, with a grey line of four straight stretches running across it.",
  };
});

/** Seeds and holes in the two halves of an apple. */
export const apple = visual("apple", (rng) => {
  const seeds = range(5).map(() => rng.int(0, 1));
  // Pockets go round from the top; a mirror swaps 1 with 4 and 2 with 3.
  const mirror = (s: number[]) => [s[0]!, s[4]!, s[3]!, s[2]!, s[1]!];
  const swap = (s: number[]) => s.map((v) => 1 - v);
  const options = [swap(mirror(seeds)), swap(seeds), mirror(seeds)];
  if (new Set([...options, seeds].map(String)).size < 4) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const half = (s: number[]) =>
    circle([0, 0], 70, { f: "#f4f4f4", w: 4 }) +
    s
      .map((v, i) => {
        const a = ((i * 72 - 90) * Math.PI) / 180;
        return circle([40 * Math.cos(a), 40 * Math.sin(a)], 12, {
          f: v ? INK : "#fff",
          w: 3,
        });
      })
      .join("");
  return {
    prompt:
      "An apple is cut in two and opened like a book. Each black seed sticks in one half and leaves an empty hole in the other. The big picture is the left half. Which is the right half?",
    choice: trio(right),
    rule: `The halves are mirror images, and a seed on one side means a hole on the other. Only the ${SIDE[right]} picture does both.`,
    width: ROW,
    height: 350,
    body:
      at(300, 84, half(seeds)) +
      tiles(172, (i) => at(90, 86, half(options[order[i]!]!)), 176),
    alt: "A round cut apple with five pockets in a star, some with a black seed and some empty. Below it are three more halves.",
  };
});
