/** Follow a line, a path or a ray. */
import {
  at,
  circle,
  counts,
  crossings,
  curve,
  dist,
  fixedOptions,
  GREY,
  head,
  INK,
  key,
  label,
  line,
  neighbours,
  onBoard,
  polygon,
  polyline,
  range,
  readable,
  rect,
  ROW,
  scatter,
  shuffleOptions,
  SIDE,
  sign,
  SIGNS,
  spin,
  squares,
  step,
  tiles,
  toLine,
  trio,
  unkey,
  visual,
  type Cell,
  type P,
  type Rng,
} from "./kit";

/** Four strings swap places on the way down; one hangs from the ball. */
export const tangle = visual("tangle", (rng) => {
  const LANES = 4;
  const LEVELS = 6;
  const x = (lane: number) => 75 + lane * 100;
  const y = (level: number) => 48 + level * 62;
  const orders = [range(LANES)];
  while (orders.length < LEVELS) orders.push(rng.shuffle(range(LANES)));
  let swaps = 0;
  for (let l = 1; l < LEVELS; l += 1)
    for (let a = 0; a < LANES; a += 1)
      for (let b = a + 1; b < LANES; b += 1) {
        const before = orders[l - 1]![a]! < orders[l - 1]![b]!;
        if (before !== orders[l]![a]! < orders[l]![b]!) swaps += 1;
      }
  if (swaps < 11 || swaps > 15) return null;
  const start = rng.int(0, LANES - 1);
  const signs = rng.shuffle(SIGNS).slice(0, LANES);
  const strand = (s: number) => {
    let d = `M${x(orders[0]![s]!)},${y(0)}`;
    for (let l = 1; l < LEVELS; l += 1) {
      const [a, b] = [x(orders[l - 1]![s]!), x(orders[l]![s]!)];
      const m = (y(l - 1) + y(l)) / 2;
      d += ` C${a},${m} ${b},${m} ${b},${y(l)}`;
    }
    return d;
  };
  const strings = range(LANES)
    .map(
      (s) =>
        `<path d="${strand(s)}" stroke="#fff" stroke-width="11"/><path d="${strand(s)}" stroke-width="4"/>`,
    )
    .join("");
  const ends = range(LANES)
    .map((s) => {
      const end: P = [x(orders[LEVELS - 1]![s]!), y(LEVELS - 1) + 20];
      return (
        sign(signs[s]!, end, 15) +
        (s === start
          ? circle([x(s), y(0) - 18], 17, { f: INK })
          : circle([x(s), y(0) - 5], 5, { f: "#fff" }))
      );
    })
    .join("");
  const right = signs[start]!;
  const wrong = rng.shuffle(signs.filter((s) => s !== right));
  return {
    prompt:
      "Follow the string that hangs from the big black ball. What is tied to its other end?",
    choice: shuffleOptions(rng, `The ${right}`, [
      `The ${wrong[0]}`,
      `The ${wrong[1]}`,
    ]),
    rule: `The string from the black ball ends at the ${right}.`,
    width: 450,
    height: y(LEVELS - 1) + 44,
    body: strings + ends,
    alt: "Four tangled strings run from top to bottom. One starts at a big black ball, and each ends at a different sign.",
  };
});

/** Closed ropes lying over each other. */
export const loops = visual("loops", (rng) => {
  const count = rng.int(3, 5);
  const ropes = range(count).map((i) => {
    const c: P = [rng.int(140, 340), rng.int(110, 230)];
    const turn = rng.int(0, 179);
    const [rx, ry] = [rng.int(55, 125), rng.int(45, 95)];
    const points = range(48).map((k): P => {
      const a = (k / 48) * Math.PI * 2;
      // The first rope is a figure of eight.
      const p: P =
        i === 0
          ? [130 * Math.sin(a), 62 * Math.sin(2 * a)]
          : [rx * Math.cos(a) * (1 + 0.08 * Math.cos(3 * a)), ry * Math.sin(a)];
      const q = spin(p, turn);
      return [c[0] + q[0], c[1] + q[1]];
    });
    return [...points, points[0]!];
  });
  if (
    ropes.flat().some((p) => p[0] < 14 || p[0] > 466 || p[1] < 14 || p[1] > 326)
  )
    return null;
  const pairs = ropes.flatMap((a, i) =>
    ropes.map((b, j) => (j > i ? crossings(a, b) : [])),
  );
  const all = pairs.flat();
  const touched = (i: number) =>
    ropes.some((b, j) => j !== i && crossings(ropes[i]!, b).length > 0);
  if (all.length < count * 2 || all.length > 14) return null;
  if (!readable(all, 38, 24) || !range(count).every(touched)) return null;
  const self = ropes[0]![0]!;
  if (all.some((c) => dist(c.p, self) < 26)) return null;
  return {
    prompt:
      "Each rope here is a closed loop with no ends, and one of them crosses itself. How many separate ropes are there?",
    choice: counts(rng, count, "rope", "ropes"),
    rule: `There are ${count} separate closed ropes, counting the one that crosses itself once.`,
    width: 480,
    height: 340,
    body: ropes.map((r) => polyline(r, { w: 5 })).join(""),
    alt: "Several closed loops of rope, all alike, lie over each other.",
  };
});

const LANDS = ["Sand", "Forest", "Lake", "Rock", "Meadow", "Snow"] as const;
/** A trail through a map of six lands. */
export const lands = visual("lands", (rng) => {
  const [W, H] = [160, 130];
  const names = rng.shuffle(LANDS);
  const route: Cell[] = [[rng.int(0, 2), rng.int(0, 1)]];
  const used = new Set<string>();
  while (route.length < 7) {
    const here = route.at(-1)!;
    const next = rng.pick(neighbours(here));
    if (!onBoard(next, 3, 2)) return null;
    const edge = [key(here), key(next)].sort().join("|");
    if (used.has(edge)) return null;
    used.add(edge);
    route.push(next);
  }
  const land = (c: Cell) => names[c[0] + 3 * c[1]]!;
  const entered = route.slice(1).map(land);
  const [right, third, fifth] = [entered[3]!, entered[2]!, entered[4]!];
  if (new Set([right, third, fifth]).size < 3) return null;
  const path = curve(
    route.map(([c, r]): P => [
      c * W + W / 2 + rng.int(-40, 40),
      r * H + H / 2 + (r ? rng.int(-34, 14) : rng.int(-14, 34)),
    ]),
  );
  const seen: string[] = [];
  for (const [px, py] of path) {
    if (px < 10 || px > 470 || py < 10 || py > 250) return null;
    const where = land([Math.floor(px / W), Math.floor(py / H)]);
    if (seen.at(-1) !== where) seen.push(where);
  }
  if (seen.join() !== route.map(land).join()) return null;
  if (!readable(crossings(path, path, true), 35, 26)) return null;
  // The trail keeps clear of the six names.
  const onName = path.some(
    ([px, py]) =>
      Math.abs((px % W) - W / 2) < 44 && (py < 32 || py > 2 * H - 32),
  );
  if (onName) return null;
  // Nowhere near a point where four lands meet.
  if ([1, 2].some((k) => toLine([k * W, H], path) < 16)) return null;
  const map = range(6)
    .map((i) => {
      const [c, r] = [i % 3, Math.floor(i / 3)];
      return (
        rect(c * W + 2, r * H + 2, W, H, {
          f: (c + r) % 2 ? "#ececec" : "#fff",
          w: 2,
        }) + label(c * W + W / 2, r ? 2 * H - 14 : 17, names[i]!, 17)
      );
    })
    .join("");
  const trail =
    polyline(path, { s: "#fff", w: 9 }) +
    polyline(path, { w: 4 }) +
    circle(path[0]!, 8, { f: INK }) +
    head(path.at(-5)!, path.at(-1)!, 18);
  return {
    prompt:
      "A walker leaves the black dot and follows the trail to the arrowhead. Which is the fourth land they enter after leaving the first?",
    choice: shuffleOptions(rng, `The ${right}`, [
      `The ${third}`,
      `The ${fifth}`,
    ]),
    rule: `After leaving ${land(route[0]!)}, the trail enters ${entered.join(", ")}. The fourth is ${right}.`,
    width: 484,
    height: 264,
    body: map + at(2, 2, trail),
    alt: "A map of six named lands in two rows of three, with a winding trail from a black dot to an arrowhead.",
  };
});

/** A path of straight stretches; a turn is 1 for right and -1 for left. */
function squarePath(rng: Rng, turns: number[]): Cell[] | null {
  let d = rng.int(0, 3);
  let here: Cell = [0, 0];
  const cells: Cell[] = [here];
  const corners: Cell[] = [here];
  for (let leg = 0; leg <= turns.length; leg += 1) {
    const length = rng.int(2, 6);
    for (let s = 0; s < length; s += 1) {
      here = step(here, d);
      // Keeps a free square around the path, so it never touches itself.
      if (
        cells
          .slice(0, -1)
          .some((c) => Math.abs(c[0] - here[0]) + Math.abs(c[1] - here[1]) < 2)
      )
        return null;
      cells.push(here);
    }
    corners.push(here);
    d += turns[leg] ?? 0;
  }
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  if (Math.max(...xs) - x0 > 7 || Math.max(...ys) - y0 > 7) return null;
  return corners.map((c): Cell => [c[0] - x0, c[1] - y0]);
}

/** Three paths: one only ever turns right. */
export const noLeft = visual("no-left", (rng) => {
  const right = rng.int(0, 2);
  const paths: Cell[][] = [];
  for (let i = 0; i < 3; i += 1) {
    const turns = range(5).map(() => 1);
    if (i !== right) turns[rng.int(1, 4)] = -1;
    let path: Cell[] | null = null;
    for (let t = 0; t < 2_000 && !path; t += 1) path = squarePath(rng, turns);
    if (!path) return null;
    paths.push(path);
  }
  return {
    prompt:
      "Walk each path from the black dot to the arrowhead. On which path do you never turn left?",
    choice: trio(right),
    rule: `On the ${SIDE[right]} path all five turns go right. Each of the others has one left turn.`,
    width: ROW,
    height: 190,
    body: tiles(190, (i) => {
      const points = paths[i]!.map((c): P => [20 + c[0] * 20, 25 + c[1] * 20]);
      return (
        polyline(points, { w: 4 }) +
        circle(points[0]!, 7, { f: INK }) +
        head(points.at(-2)!, points.at(-1)!, 14)
      );
    }),
    alt: "Three paths with square corners, each from a black dot to an arrowhead.",
  };
});

/** A view through slanted mirrors. */
export const mirrors = visual("mirrors", (rng) => {
  const N = 5;
  const S = 56;
  const board = new Map<string, 1 | -1>(); // 1 is "/", -1 is "\"
  const spots = rng.shuffle(
    range(N * N).map((i): Cell => [i % N, Math.floor(i / N)]),
  );
  for (const c of spots.slice(0, rng.int(6, 8)))
    board.set(key(c), rng.next() < 0.5 ? 1 : -1);
  const row = rng.int(0, N - 1);
  const entry = key([-1, row]);
  const trace = (skip?: string) => {
    let here: Cell = [0, row];
    let d = 1;
    let bounces = 0;
    while (onBoard(here, N, N)) {
      const mirror = key(here) === skip ? undefined : board.get(key(here));
      if (mirror) {
        // "/" swaps up with right and down with left; "\" the other pairs.
        d = (mirror === 1 ? [1, 0, 3, 2] : [3, 2, 1, 0])[d]!;
        bounces += 1;
      }
      here = step(here, d);
      if (bounces > 12) return null;
    }
    return { exit: here, bounces };
  };
  const real = trace();
  if (!real || real.bounces < 4 || key(real.exit) === entry) return null;
  const wrong = new Map<string, Cell>();
  for (const m of board.keys()) {
    const other = trace(m);
    if (other && ![key(real.exit), entry].includes(key(other.exit)))
      wrong.set(key(other.exit), other.exit);
  }
  if (wrong.size < 2) return null;
  const exits = [real.exit, ...rng.shuffle([...wrong.values()]).slice(0, 2)];
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  const centre = (c: Cell): P => [84 + c[0] * S, 84 + c[1] * S];
  const eye = centre([0, row])[1];
  const body =
    squares(56, 56, N, N, S, "#c4c4c4") +
    [...board]
      .map(([k, kind]) => {
        const [x, y] = centre(unkey(k));
        return line([x - 19, y + 19 * kind], [x + 19, y - 19 * kind], { w: 6 });
      })
      .join("") +
    scatter(exits.map((c, i) => [centre(c), sign(signs[i]!, centre(c), 15)])) +
    line([8, eye], [38, eye], { w: 5 }) +
    head([8, eye], [50, eye], 18);
  return {
    prompt:
      "You look in along the arrow. The slanted lines are mirrors, shiny on both sides, and each one turns your view a quarter turn. What do you see?",
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `The view bounces ${real.bounces} times and leaves the board at the ${signs[0]}.`,
    width: 392,
    height: 392,
    body,
    alt: "A five by five board with slanted mirrors, an arrow pointing in from one side, and three signs around the edge.",
  };
});

/** Three pipes folded on squared paper. */
export const pipes = visual("pipes", (rng) => {
  const [COLS, ROWS, S] = [10, 7, 46];
  const taken = new Set<string>();
  const lengths = rng.shuffle([
    rng.int(10, 12),
    rng.int(14, 15),
    rng.int(18, 19),
  ]);
  const runs: Cell[][] = [];
  for (const length of lengths) {
    const run: Cell[] = [];
    let here: Cell | undefined = [rng.int(0, COLS - 1), rng.int(0, ROWS - 1)];
    while (here && run.length < length) {
      if (taken.has(key(here))) return null;
      taken.add(key(here));
      run.push(here);
      const free: Cell[] = neighbours(here).filter(
        (c) => onBoard(c, COLS, ROWS) && !taken.has(key(c)),
      );
      here = free.length ? rng.pick(free) : undefined;
    }
    if (run.length < length) return null;
    runs.push(run);
  }
  const spread = (run: Cell[]) =>
    ([0, 1] as const).reduce<number>((s, k) => {
      const v = run.map((c) => c[k]);
      return s + Math.max(...v) - Math.min(...v);
    }, 0);
  const longest = lengths.indexOf(Math.max(...lengths));
  // The longest pipe is folded up: another one reaches at least as far.
  if (
    !runs.some((r, i) => i !== longest && spread(r) >= spread(runs[longest]!))
  )
    return null;
  const looks = [INK, "#a8a8a8", "#fff"];
  const body =
    squares(8, 8, COLS, ROWS, S, "#cfcfcf") +
    runs
      .map((run, i) => {
        const points = run.map((c): P => [
          8 + (c[0] + 0.5) * S,
          8 + (c[1] + 0.5) * S,
        ]);
        return (
          polyline(points, { w: 24 }) + polyline(points, { s: looks[i], w: 18 })
        );
      })
      .join("");
  return {
    prompt: "Each pipe runs from square to square. Which pipe is the longest?",
    choice: fixedOptions(
      ["The black pipe", "The grey pipe", "The white pipe"],
      longest,
    ),
    rule: `The pipes fill ${lengths[0]} (black), ${lengths[1]} (grey) and ${lengths[2]} (white) squares.`,
    width: COLS * S + 16,
    height: ROWS * S + 16,
    body,
    alt: "Three pipes in three shades, folded back and forth on squared paper.",
  };
});

/** Two ropes with beads; only one starts at the knot. */
export const beads = visual("beads", (rng) => {
  const wander = () =>
    curve(range(6).map((): P => [rng.int(30, 450), rng.int(30, 290)]));
  const [a, b] = [wander(), wander()];
  if (
    [...a, ...b].some((p) => p[0] < 18 || p[0] > 462 || p[1] < 18 || p[1] > 302)
  )
    return null;
  const between = crossings(a, b);
  if (between.length < 3 || between.length > 6) return null;
  const hits = [...crossings(a, a, true), ...crossings(b, b, true), ...between];
  if (hits.length > 8 || !readable(hits, 36, 32)) return null;
  const ends = [a[0]!, a.at(-1)!, b[0]!, b.at(-1)!];
  if (ends.some((p, i) => ends.some((q, j) => j > i && dist(p, q) < 50)))
    return null;
  const clear = (p: P, gap = 24) => hits.every((h) => dist(h.p, p) > gap);
  // The ropes never run close together without crossing.
  if (a.some((p) => clear(p) && toLine(p, b) < 13)) return null;
  const spot = (rope: P[], from: number, to: number) => {
    const free = rope
      .slice(Math.floor(rope.length * from), Math.floor(rope.length * to))
      .filter((p) => clear(p, 26) && ends.every((e) => dist(e, p) > 26));
    return free.length ? rng.pick(free) : null;
  };
  const first = spot(a, 0.15, 0.45);
  const last = spot(a, 0.6, 0.88);
  const other = spot(b, 0.2, 0.9);
  if (!first || !last || !other) return null;
  if (Math.min(dist(first, last), dist(other, last), dist(first, other)) < 45)
    return null;
  const names = rng.shuffle(["round", "square", "triangle"] as const);
  const bead = (name: string, [x, y]: P) =>
    name === "round"
      ? circle([x, y], 11, { f: "#fff" })
      : name === "square"
        ? rect(x - 10, y - 10, 20, 20, { f: "#fff" })
        : polygon(
            [
              [x, y - 13],
              [x + 13, y + 10],
              [x - 13, y + 10],
            ],
            { f: "#fff" },
          );
  return {
    prompt:
      "Two ropes cross each other. Follow the one that starts at the big black knot. Which bead on it do you pass last?",
    choice: shuffleOptions(rng, `The ${names[0]} bead`, [
      `The ${names[1]} bead`,
      `The ${names[2]} bead`,
    ]),
    rule: `The rope from the knot passes the ${names[1]} bead and then the ${names[0]} one. The ${names[2]} bead is on the other rope.`,
    width: 480,
    height: 320,
    body:
      scatter([a, b].map((r) => [r[20]!, polyline(r, { w: 4 })])) +
      circle(a[0]!, 13, { f: INK }) +
      scatter([last, first, other].map((p, i) => [p, bead(names[i]!, p)])),
    alt: "Two ropes, drawn alike, cross several times. One starts at a black knot. Three beads of different shapes sit on them.",
  };
});

/** A chain of balls folded into a clump. */
export const caterpillar = visual("caterpillar", (rng) => {
  const HEAD = 2;
  const missing = rng.pick([0, 2, 6, 8]);
  const open = range(9)
    .filter((i) => i !== missing)
    .map((i): Cell => [i % 3, Math.floor(i / 3)]);
  const chain = range(7).map(() => rng.int(0, 1));
  const dark = chain.reduce((s, v) => s + v, 0);
  if (dark < 3 || dark > 4) return null;
  type Clump = Map<string, number>;
  const spells = (clump: Clump) => {
    const walk = (here: string, seen: string[]): boolean =>
      seen.length === 8 ||
      neighbours(unkey(here))
        .map(key)
        .some(
          (k) =>
            clump.get(k) === chain[seen.length - 1] &&
            !seen.includes(k) &&
            walk(k, [...seen, k]),
        );
    const start = [...clump].find(([, v]) => v === HEAD)![0];
    return walk(start, [start]);
  };
  const find = (good: boolean): Clump | null => {
    for (let t = 0; t < 800; t += 1) {
      const balls = rng.shuffle([HEAD, ...chain]);
      const clump = new Map(open.map((c, i) => [key(c), balls[i]!]));
      if (spells(clump) === good) return clump;
    }
    return null;
  };
  const right = rng.int(0, 2);
  const clumps = range(3).map((i) => find(i === right));
  if (clumps.some((c) => !c)) return null;
  const ball = (p: P, v: number) =>
    v === HEAD
      ? circle(p, 19, { f: "#fff" }) +
        circle([p[0] - 7, p[1] - 3], 2.5, { f: INK, w: 1 }) +
        circle([p[0] + 7, p[1] - 3], 2.5, { f: INK, w: 1 }) +
        polyline(
          [
            [p[0] - 7, p[1] + 6],
            [p[0], p[1] + 10],
            [p[0] + 7, p[1] + 6],
          ],
          { w: 2 },
        )
      : circle(p, 19, { f: v ? INK : "#fff" });
  return {
    prompt:
      "This caterpillar curls up so that each ball still touches the next one, side to side or top to bottom. Which clump could it be?",
    choice: trio(right),
    rule: `In the ${SIDE[right]} clump you can step from the head to each next ball in the right order. In the others the order breaks.`,
    width: ROW,
    height: 250,
    body:
      [HEAD, ...chain].map((v, i) => ball([130 + i * 48, 34], v)).join("") +
      tiles(
        176,
        (i) =>
          [...clumps[i]!]
            .map(([k, v]) => {
              const [c, r] = unkey(k);
              return ball([42 + c * 48, 40 + r * 48], v);
            })
            .join(""),
        70,
      ),
    alt: "A caterpillar with a face and seven black or white balls in a row. Below it are three clumps of eight balls.",
  };
});

/** Two jagged lines. */
export const crossingLines = visual("crossing-lines", (rng) => {
  const NODES = 8;
  const make = () =>
    range(NODES).map((i): P => [20 + i * 62, rng.int(25, 255)]);
  const [a, b] = [make(), make()];
  if (a.some((p, i) => Math.abs(p[1] - b[i]![1]) < 24)) return null;
  const hits = crossings(a, b);
  if (hits.length < 3 || hits.length > 6 || !readable(hits, 22, 34))
    return null;
  return {
    prompt: "How many times do the black line and the grey line cross?",
    choice: counts(rng, hits.length, "time", "times"),
    rule: `The lines cross ${hits.length} times.`,
    width: 474,
    height: 280,
    body: polyline(b, { w: 5, s: GREY }) + polyline(a, { w: 4 }),
    alt: "A black and a grey zigzag line run from one side to the other, crossing on the way.",
  };
});

/** Three twigs; one of them, copied onto its own tips, grew the tree. */
export const twig = visual("twig", (rng) => {
  type Arm = { turn: number; length: number };
  const make = (): Arm[] => {
    const arms = rng.pick([2, 2, 3]);
    const turns =
      arms === 3
        ? [-50, 0, 50]
        : rng.pick([
            [-45, 20],
            [-20, 45],
            [-35, 35],
            [-55, 30],
          ]);
    return turns.map((turn) => ({
      turn,
      length: rng.pick([0.48, 0.62, 0.76]),
    }));
  };
  const twigs = range(3).map(make);
  const same = (a: Arm[], b: Arm[]) => JSON.stringify(a) === JSON.stringify(b);
  if (twigs.some((a, i) => twigs.some((b, j) => j > i && same(a, b))))
    return null;
  const right = rng.int(0, 2);
  const grow = (
    arms: Arm[],
    from: P,
    turn: number,
    size: number,
    left: number,
  ): [P, P][] => {
    const to: P = [
      from[0] + size * Math.sin((turn * Math.PI) / 180),
      from[1] - size * Math.cos((turn * Math.PI) / 180),
    ];
    return [
      [from, to],
      ...(left
        ? arms.flatMap((a) =>
            grow(arms, to, turn + a.turn, size * a.length, left - 1),
          )
        : []),
    ];
  };
  const tree = grow(twigs[right]!, [0, 0], 0, 78, 3);
  const points = tree.flat();
  const [x0, x1] = [
    Math.min(...points.map((p) => p[0])),
    Math.max(...points.map((p) => p[0])),
  ];
  const top = Math.min(...points.map((p) => p[1]));
  if (x1 - x0 > 300 || -top > 205) return null;
  const draw = (lines: [P, P][], w: number) =>
    lines.map(([a, b]) => line(a, b, { w })).join("");
  return {
    prompt:
      "Start with one twig. Put a smaller copy of it on each of its tips, and then again on every new tip. Which twig grew the big tree?",
    choice: trio(right),
    rule: `Every fork in the tree is a copy of the ${SIDE[right]} twig: the same number of arms, the same angles and the same long and short sides.`,
    width: ROW,
    height: 390,
    body:
      at(300 - (x0 + x1) / 2, 218, draw(tree, 4)) +
      tiles(
        160,
        (i) => at(90, 142, draw(grow(twigs[i]!, [0, 0], 0, 62, 1), 5)),
        228,
      ),
    alt: "A branching tree made of straight lines. Below it are three small twigs, each a stem with two or three arms.",
  };
});
