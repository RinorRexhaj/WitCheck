/** Inside and outside, what is connected, and what lies on top of what. */
import {
  at,
  circle,
  cluster,
  counts,
  crossings,
  fixedOptions,
  head,
  inside,
  INK,
  key,
  line,
  neighbours,
  onBoard,
  outline,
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
  toSegment,
  trio,
  visual,
  type Cell,
  type P,
} from "./kit";

/** A winding closed fence; one of three signs is inside. */
export const fence = visual("fence", (rng) => {
  const [COLS, ROWS, S] = [11, 7, 42];
  // A branching corridor, one square wide: its outline is the fence.
  const cells: Cell[] = [[rng.int(1, 9), rng.int(1, 5)]];
  const has = new Set([key(cells[0]!)]);
  const fits = (c: Cell) => {
    if (!onBoard(c, COLS, ROWS) || has.has(key(c))) return false;
    const around = range(9)
      .map((i): Cell => [c[0] + (i % 3) - 1, c[1] + Math.floor(i / 3) - 1])
      .filter((d) => has.has(key(d)));
    const touching = neighbours(c).filter((d) => has.has(key(d)));
    // Touches one square only, and no other even at a corner.
    return (
      touching.length === 1 &&
      around.every(
        (d) =>
          key(d) === key(touching[0]!) ||
          neighbours(d).some((e) => key(e) === key(touching[0]!)),
      )
    );
  };
  for (let t = 0; t < 900; t += 1) {
    const from = rng.next() < 0.75 ? cells.at(-1)! : rng.pick(cells);
    const next = rng.pick(neighbours(from));
    if (!fits(next)) continue;
    has.add(key(next));
    cells.push(next);
  }
  if (cells.length < 30) return null;
  // Places outside the fence but deep in its bays.
  const bays = range(COLS * ROWS)
    .map((i): Cell => [i % COLS, Math.floor(i / COLS)])
    .filter(
      (c) =>
        !has.has(key(c)) &&
        c[0] > 1 &&
        c[0] < COLS - 2 &&
        c[1] > 1 &&
        c[1] < ROWS - 2 &&
        neighbours(c).filter((d) => has.has(key(d))).length >= 2,
    );
  if (bays.length < 2) return null;
  const within = cells.filter(
    (c) => c[0] > 1 && c[0] < COLS - 2 && c[1] > 0 && c[1] < ROWS - 1,
  );
  if (!within.length) return null;
  const spots = [rng.pick(within), ...rng.shuffle(bays).slice(0, 2)];
  const far = spots.every((a, i) =>
    spots.every(
      (b, j) => j <= i || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1,
    ),
  );
  if (!far) return null;
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  const scale = ([x, y]: P): P => [12 + x * S, 12 + y * S];
  return {
    prompt:
      "The line is one closed fence with no gaps. Which sign is inside it?",
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `From the ${signs[1]} and the ${signs[2]} you can walk out without crossing the line. The ${signs[0]} is shut in.`,
    width: COLS * S + 24,
    height: ROWS * S + 24,
    body:
      outline(cells)
        .map(([a, b]) => line(scale(a), scale(b), { w: 5 }))
        .join("") +
      scatter(
        spots.map((c, i) => {
          const p = scale([c[0] + 0.5, c[1] + 0.5]);
          return [p, sign(signs[i]!, p, 10)];
        }),
      ),
    alt: "A long winding closed line with many bays, and three small signs among its turns.",
  };
});

/** A rope that should keep rings and triangles apart. */
export const ropeSorts = visual("rope-sorts", (rng) => {
  const H = 270;
  const right = rng.int(0, 2);
  const fields = range(3).map((i) => {
    const [a, b, c] = [rng.int(26, 40), rng.int(0, 628) / 100, rng.int(8, 16)];
    const x = (y: number) =>
      90 +
      a * Math.sin((y / H) * Math.PI * 4.2 + b) +
      c * Math.sin((y / H) * Math.PI * 9 + b * 2);
    const rope = range(91).map((k): P => [x(k * 3), k * 3]);
    const marks: { p: P; ring: boolean }[] = [];
    const place = (ring: boolean, side: number, deep: boolean) => {
      for (let t = 0; t < 300; t += 1) {
        const p: P = [rng.int(16, 164), rng.int(20, H - 20)];
        if (Math.sign(p[0] - x(p[1])) !== side) continue;
        const gap = toLine(p, rope);
        // A deep mark sits in a bend, past the centre line.
        if (gap < 15 || (deep && (p[0] - 90) * side > -4)) continue;
        if (marks.some((m) => Math.hypot(m.p[0] - p[0], m.p[1] - p[1]) < 25))
          continue;
        marks.push({ p, ring });
        return true;
      }
      return false;
    };
    const wrong = i === right;
    const ok =
      place(wrong, 1, true) && // on the right, in a bend to the left
      place(false, 1, true) &&
      place(true, -1, true) &&
      range(3).every(() => place(true, -1, false)) &&
      range(3).every(() => place(false, 1, false));
    return ok ? { rope, marks } : null;
  });
  if (fields.some((f) => !f)) return null;
  const triangle = ([x, y]: P) =>
    polygon(
      [
        [x, y - 9],
        [x + 9, y + 7],
        [x - 9, y + 7],
      ],
      { f: INK, w: 1 },
    );
  return {
    prompt:
      "A rope runs down each field to keep the rings on one side and the triangles on the other. In which field does it fail?",
    choice: trio(right),
    rule: `In the ${SIDE[right]} field one ring is on the triangles' side of the rope. In the others every ring and triangle is on its own side.`,
    width: ROW,
    height: H + 8,
    body: tiles(H + 8, (i) => {
      const f = fields[i]!;
      return (
        at(0, 4, polyline(f.rope, { w: 4 })) +
        scatter(
          f.marks.map(({ p, ring }) => [
            p,
            at(0, 4, ring ? circle(p, 8, { w: 3 }) : triangle(p)),
          ]),
        )
      );
    }),
    alt: "Three fields. A wavy rope runs down each one, with rings and black triangles on both sides.",
  };
});

/** String between pegs: some areas are shut, others have a gap. */
export const fields = visual("fields", (rng) => {
  const [COLS, ROWS, S] = [7, 4, 62];
  type Edge = [P, P];
  const name = ([a, b]: Edge) => [key(a), key(b)].sort().join("|");
  const strings = new Map<string, Edge>();
  const areas = rng.int(3, 5);
  const taken = new Set<string>();
  for (let i = 0; i < areas + 1; i += 1) {
    const shape = cluster(rng, rng.int(1, 3), COLS, ROWS);
    if (shape.some((c) => taken.has(key(c)))) return null;
    for (const c of shape) taken.add(key(c));
    const edges = outline(shape);
    // The last shape is left open: one string is missing.
    if (i === areas) {
      const loose = edges.filter((e) => !strings.has(name(e)));
      if (loose.length < edges.length - 1 || edges.length < 6) return null;
      edges.splice(rng.int(0, edges.length - 1), 1);
    }
    for (const e of edges) strings.set(name(e), e);
  }
  // Loose ends that lead nowhere.
  for (let i = 0; i < 4; i += 1) {
    const a: Cell = [rng.int(0, COLS), rng.int(0, ROWS)];
    const b = step(a, rng.int(0, 3));
    if (onBoard(b, COLS + 1, ROWS + 1)) strings.set(name([a, b]), [a, b]);
  }
  // Count closed areas from the strings alone: flood the squares, and every
  // group that can't reach the outside is an area.
  const wall = (c: Cell, d: number) => {
    const [x, y] = c;
    const e: Edge[] = [
      [
        [x, y],
        [x + 1, y],
      ],
      [
        [x + 1, y],
        [x + 1, y + 1],
      ],
      [
        [x, y + 1],
        [x + 1, y + 1],
      ],
      [
        [x, y],
        [x, y + 1],
      ],
    ];
    return strings.has(name(e[d]!));
  };
  const seen = new Set<string>();
  const flood = (start: Cell) => {
    const stack = [start];
    seen.add(key(start));
    while (stack.length) {
      const c = stack.pop()!;
      for (const d of range(4)) {
        const next = step(c, d);
        const near =
          next[0] >= -1 && next[0] <= COLS && next[1] >= -1 && next[1] <= ROWS;
        if (!near || wall(c, d) || seen.has(key(next))) continue;
        seen.add(key(next));
        stack.push(next);
      }
    }
  };
  flood([-1, -1]);
  let closed = 0;
  for (const i of range(COLS * ROWS)) {
    const c: Cell = [i % COLS, Math.floor(i / COLS)];
    if (seen.has(key(c))) continue;
    closed += 1;
    flood(c);
  }
  if (closed !== areas || strings.size > 34) return null;
  const spot = ([x, y]: P): P => [18 + x * S, 18 + y * S];
  return {
    prompt:
      "String is stretched between the pegs. How many separate areas are completely closed in by string?",
    choice: counts(rng, closed, "area", "areas"),
    rule: `${closed} areas are shut on every side. The others have a gap.`,
    width: COLS * S + 36,
    height: ROWS * S + 36,
    body:
      [...strings.values()]
        .map(([a, b]) => line(spot(a), spot(b), { w: 4 }))
        .join("") +
      range((COLS + 1) * (ROWS + 1))
        .map((i) =>
          circle(spot([i % (COLS + 1), Math.floor(i / (COLS + 1))]), 4, {
            f: INK,
            w: 1,
          }),
        )
        .join(""),
    alt: "A board of pegs with straight strings between some of them, making closed and open shapes.",
  };
});

/** Three flags on black squares; one can reach the edge. */
export const wayOut = visual("way-out", (rng) => {
  const [COLS, ROWS, S] = [11, 8, 38];
  const owner = new Map<string, number>();
  const free = (c: Cell, me: number) =>
    onBoard(c, COLS, ROWS) &&
    !owner.has(key(c)) &&
    range(9).every((i) => {
      const o = owner.get(
        key([c[0] + (i % 3) - 1, c[1] + Math.floor(i / 3) - 1]),
      );
      return o === undefined || o === me;
    });
  const rim = (c: Cell) =>
    c[0] === 0 || c[1] === 0 || c[0] === COLS - 1 || c[1] === ROWS - 1;
  const starts: Cell[] = [];
  for (const me of range(3)) {
    let here: Cell = [rng.int(2, COLS - 3), rng.int(2, ROWS - 3)];
    if (!free(here, me)) return null;
    starts.push(here);
    owner.set(key(here), me);
    const mine = [here];
    for (let t = 0; t < 120 && mine.length < 17; t += 1) {
      const next = rng.pick(
        neighbours(rng.next() < 0.8 ? here : rng.pick(mine)),
      );
      if (!free(next, me)) continue;
      // No thick blocks, so the paths stay paths.
      if (neighbours(next).filter((d) => owner.get(key(d)) === me).length > 1)
        continue;
      if (rim(next) && (me !== 0 || mine.length < 9)) continue;
      owner.set(key(next), me);
      mine.push(next);
      here = next;
      if (rim(next)) break;
    }
    if (mine.length < 9 || mine.some(rim) !== (me === 0)) return null;
  }
  // Checked again from the finished map alone.
  const reaches = (start: Cell) => {
    const seen = new Set([key(start)]);
    const stack = [start];
    while (stack.length) {
      const c = stack.pop()!;
      if (rim(c)) return true;
      for (const d of neighbours(c))
        if (owner.has(key(d)) && !seen.has(key(d))) {
          seen.add(key(d));
          stack.push(d);
        }
    }
    return false;
  };
  if (starts.map(reaches).join() !== "true,false,false") return null;
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  return {
    prompt:
      "You can walk on dark squares only: up, down, left or right, never diagonally. From which sign can you reach the edge of the map?",
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `The dark path from the ${signs[0]} runs on to a square at the edge. The other two paths stop before it.`,
    width: COLS * S + 12,
    height: ROWS * S + 12,
    body:
      range(COLS * ROWS)
        .map((i) => {
          const c: Cell = [i % COLS, Math.floor(i / COLS)];
          return rect(6 + c[0] * S, 6 + c[1] * S, S, S, {
            f: owner.has(key(c)) ? "#4a4a4a" : "#fff",
            s: "#bdbdbd",
            w: 1,
          });
        })
        .join("") +
      rect(6, 6, COLS * S, ROWS * S, { w: 4 }) +
      scatter(
        starts.map((c, i) => {
          const p: P = [6 + (c[0] + 0.5) * S, 6 + (c[1] + 0.5) * S];
          return [p, sign(signs[i]!, p, 11, "#fff")];
        }),
      ),
    alt: "A map of light and dark squares with three white signs standing on dark ones.",
  };
});

/** A robot that can go straight or turn left, never right. */
export const robot = visual("robot", (rng) => {
  const [COLS, ROWS, S] = [5, 4, 66];
  const cells = range(COLS * ROWS).map((i): Cell => [
    i % COLS,
    Math.floor(i / COLS),
  ]);
  const blocked = new Set(rng.shuffle(cells).slice(0, rng.int(6, 8)).map(key));
  const start = rng.pick(cells);
  const facing = rng.int(0, 3);
  if (blocked.has(key(start))) return null;
  const reach = (turns: number[]) => {
    const seen = new Set([`${key(start)},${facing}`]);
    const queue: [Cell, number, number][] = [[start, facing, 0]];
    const far = new Map<string, number>();
    while (queue.length) {
      const [c, d, n] = queue.shift()!;
      if (!far.has(key(c))) far.set(key(c), n);
      for (const t of turns) {
        const e = (d + t + 4) % 4;
        const next = step(c, e);
        const state = `${key(next)},${e}`;
        if (
          !onBoard(next, COLS, ROWS) ||
          blocked.has(key(next)) ||
          seen.has(state)
        )
          continue;
        seen.add(state);
        queue.push([next, e, n + 1]);
      }
    }
    return far;
  };
  const real = reach([0, -1]);
  const free = reach([0, -1, 1]);
  const never = cells.filter(
    (c) => !real.has(key(c)) && free.has(key(c)) && key(c) !== key(start),
  );
  const can = cells.filter((c) => (real.get(key(c)) ?? 0) >= 3);
  if (!never.length || can.length < 2) return null;
  const spots = [rng.pick(never), ...rng.shuffle(can).slice(0, 2)];
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  const mid = (c: Cell): P => [8 + (c[0] + 0.5) * S, 8 + (c[1] + 0.5) * S];
  const [x, y] = mid(start);
  const nose = spin([0, -13], facing * 90);
  return {
    prompt:
      "This robot drives from square to square. It can go straight on or turn left, but it can't turn right or reverse. Dark squares are walls. Which sign can it never reach?",
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `Going only straight or left, the robot can get to the ${signs[1]} and the ${signs[2]}. Every way to the ${signs[0]} needs a right turn.`,
    width: COLS * S + 16,
    height: ROWS * S + 16,
    body:
      cells
        .map((c) =>
          rect(8 + c[0] * S, 8 + c[1] * S, S, S, {
            f: blocked.has(key(c)) ? "#6b6b6b" : "#fff",
            s: "#bdbdbd",
            w: 1.5,
          }),
        )
        .join("") +
      rect(8, 8, COLS * S, ROWS * S, { w: 5 }) +
      scatter(spots.map((c, i) => [mid(c), sign(signs[i]!, mid(c), 15)])) +
      circle([x, y], 21, { f: "#fff" }) +
      head([x - nose[0], y - nose[1]], [x + nose[0], y + nose[1]], 24),
    alt: "A yard of squares, some of them walls, with a round robot whose arrow shows where it faces, and three signs.",
  };
});

/** Sticks dropped in a pile; one has nothing on top of it. */
export const sticks = visual("sticks", (rng) => {
  const COUNT = 5;
  const looks = [INK, "#a3a3a3", "#fff"];
  const pile = range(COUNT).map((): [P, P] => {
    const c: P = [rng.int(150, 310), rng.int(110, 210)];
    const half = spin([rng.int(105, 140), 0], rng.int(0, 179));
    return [
      [c[0] - half[0], c[1] - half[1]],
      [c[0] + half[0], c[1] + half[1]],
    ];
  });
  if (
    pile.flat().some((p) => p[0] < 16 || p[0] > 444 || p[1] < 16 || p[1] > 304)
  )
    return null;
  const meet = pile.map((a) =>
    pile.map((b) => (a === b ? [] : crossings(a, b))),
  );
  const all = meet.flatMap((row, i) => row.filter((_, j) => j > i).flat());
  if (!readable(all, 32, 30)) return null;
  // No stick ends just short of another, or just past it.
  if (
    pile.some((s, i) =>
      s.some((end) =>
        pile.some((o, j) => j !== i && toSegment(end, o[0], o[1]) < 22),
      ),
    )
  )
    return null;
  // Later sticks lie on earlier ones wherever they cross.
  const above = (i: number) =>
    range(COUNT).filter((j) => j > i && meet[i]![j]!.length > 0).length;
  const below = (i: number) =>
    range(COUNT).filter((j) => j < i && meet[i]![j]!.length > 0).length;
  const named = rng.shuffle(range(COUNT)).slice(0, 3);
  const free = named.filter((i) => above(i) === 0);
  if (free.length !== 1) return null;
  // The free stick isn't simply the one with no crossings, or drawn last.
  if (named.some((i) => above(i) + below(i) < 2) || free[0] === COUNT - 1)
    return null;
  const right = named.indexOf(free[0]!);
  return {
    prompt:
      "You may only lift a stick that has nothing lying on top of it. Which of these sticks can you lift first?",
    choice: fixedOptions(
      ["The black stick", "The grey stick", "The white stick"],
      right,
    ),
    rule: `Nothing lies on the ${["black", "grey", "white"][right]} stick. Each of the other two has at least one stick across it.`,
    width: 460,
    height: 320,
    body: pile
      .map(([a, b], i) => {
        const look = named.indexOf(i);
        return (
          line(a, b, { w: 18 }) +
          line(a, b, { s: look < 0 ? "#fff" : looks[look], w: 12 }) +
          (look < 0 ? line(a, b, { w: 4, d: "1 11" }) : "")
        );
      })
      .join(""),
    alt: "Five sticks in a pile, lying across each other. One is black, one grey, one white and the rest dotted.",
  };
});

/** Sheets of paper; which one went down first? */
export const sheets = visual("sheets", (rng) => {
  const COUNT = 5;
  const [W, H] = [460, 320];
  const pile = range(COUNT).map(() => ({
    c: [rng.int(110, 350), rng.int(90, 230)] as P,
    w: rng.int(115, 185),
    h: rng.int(85, 130),
    turn: rng.int(-35, 35),
  }));
  const on = (i: number, p: P) => {
    const s = pile[i]!;
    const q = spin([p[0] - s.c[0], p[1] - s.c[1]], -s.turn);
    return Math.abs(q[0]) <= s.w / 2 && Math.abs(q[1]) <= s.h / 2;
  };
  const top = (p: P) => [...range(COUNT)].reverse().find((i) => on(i, p)) ?? -1;
  const STEP = 5;
  const seen = range(COUNT).map((): P[] => []);
  const over = range(COUNT).map(() => new Map<number, number>());
  for (let x = 0; x <= W; x += STEP)
    for (let y = 0; y <= H; y += STEP) {
      const i = top([x, y]);
      if (i < 0) continue;
      if (x < 10 || x > W - 10 || y < 10 || y > H - 10) return null;
      seen[i]!.push([x, y]);
      // Evidence that i lies on j: j shows right beside i's edge.
      for (const q of [
        [x + STEP, y],
        [x - STEP, y],
        [x, y + STEP],
        [x, y - STEP],
      ] as P[]) {
        const j = top(q);
        if (j >= 0 && j < i && on(j, [x, y]))
          over[i]!.set(j, (over[i]!.get(j) ?? 0) + 1);
      }
    }
  // Every sheet but the first can be seen to lie on another one.
  if (
    range(COUNT - 1).some((i) => ![...over[i + 1]!.values()].some((v) => v > 8))
  )
    return null;
  const names = ["star", "moon", "drop", "house", "heart"] as const;
  const signs = rng.shuffle(names);
  const spots = seen.map((points, i) => {
    const clear = points.filter((p) =>
      range(8).every((k) => {
        const a = (k / 8) * Math.PI * 2;
        return top([p[0] + 21 * Math.cos(a), p[1] + 21 * Math.sin(a)]) === i;
      }),
    );
    return clear.length ? clear[Math.floor(clear.length / 2)]! : null;
  });
  if (spots.some((s) => !s)) return null;
  const wrong = rng.shuffle([1, 2, 3, 4]).slice(0, 2);
  return {
    prompt:
      "Five sheets of paper were put down one after another. Which sheet was put down first?",
    choice: shuffleOptions(rng, `The sheet with the ${signs[0]}`, [
      `The sheet with the ${signs[wrong[0]!]}`,
      `The sheet with the ${signs[wrong[1]!]}`,
    ]),
    rule: `Every other sheet lies on top of a sheet. The one with the ${signs[0]} lies on none.`,
    width: W,
    height: H,
    body:
      pile
        .map((s, i) =>
          at(
            s.c[0],
            s.c[1],
            rect(-s.w / 2, -s.h / 2, s.w, s.h, {
              f: ["#fff", "#f0f0f0", "#e2e2e2"][i % 3],
            }),
            s.turn,
          ),
        )
        .join("") + scatter(spots.map((p, i) => [p!, sign(signs[i]!, p!, 13)])),
    alt: "Five sheets of paper lie partly over each other, each with its own sign.",
  };
});

/** Simple cut-outs, as points around their centre. */
const CUTOUTS: Record<string, P[]> = {
  circle: range(40).map((i): P => {
    const a = (i / 40) * Math.PI * 2;
    return [46 * Math.cos(a), 46 * Math.sin(a)];
  }),
  square: [
    [-42, -42],
    [42, -42],
    [42, 42],
    [-42, 42],
  ],
  triangle: [
    [0, -56],
    [56, 42],
    [-56, 42],
  ],
  star: range(10).map((i): P => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 26 : 62;
    return [r * Math.cos(a), r * Math.sin(a)];
  }),
  cross: [
    [-17, -54],
    [17, -54],
    [17, -17],
    [54, -17],
    [54, 17],
    [17, 17],
    [17, 54],
    [-17, 54],
    [-17, 17],
    [-54, 17],
    [-54, -17],
    [-17, -17],
  ],
  halfMoon: [
    ...range(21).map((i): P => {
      const a = Math.PI + (i / 20) * Math.PI;
      return [56 * Math.cos(a), 28 + 56 * Math.sin(a)];
    }),
  ],
};

/** A flat silhouette of several cut-outs; which one isn't in it? */
export const unused = visual("unused", (rng) => {
  const names = rng.shuffle(Object.keys(CUTOUTS));
  const used = names.slice(0, 3).map((name) => ({
    shape: CUTOUTS[name]!.map((p): P => [p[0], p[1]]),
    by: [rng.int(-62, 62), rng.int(-38, 38)] as P,
  }));
  const placed = used.map((u) =>
    u.shape.map((p): P => [p[0] + u.by[0], p[1] + u.by[1]]),
  );
  const covered = (p: P) => placed.some((s) => inside(p, s));
  // Each cut-out still shows a good part of its own outline.
  const shown = placed.map((s, i) => {
    const edge = s.flatMap((a, k) => {
      const b = s[(k + 1) % s.length]!;
      return range(6).map((t): P => [
        a[0] + ((b[0] - a[0]) * t) / 6,
        a[1] + ((b[1] - a[1]) * t) / 6,
      ]);
    });
    const free = edge.filter((p) =>
      placed.every((o, j) => j === i || !inside(p, o)),
    );
    return free.length / edge.length;
  });
  if (shown.some((v) => v < 0.38) || shown.every((v) => v > 0.75)) return null;
  // All three hang together as one blob.
  const touch = (i: number) =>
    placed.some((o, j) => j !== i && placed[i]!.some((p) => inside(p, o)));
  if (!range(3).every(touch)) return null;
  const out = CUTOUTS[names[3]!]!;
  for (let dx = -110; dx <= 110; dx += 5)
    for (let dy = -80; dy <= 80; dy += 5)
      if (out.every((p) => covered([p[0] * 0.93 + dx, p[1] * 0.93 + dy])))
        return null;
  const right = rng.int(0, 2);
  const order = rng.shuffle([0, 1, 2]).slice(0, 2);
  const shapes = range(3).map((i) =>
    i === right ? out : used[order[i < right ? i : i - 1]!]!.shape,
  );
  return {
    prompt:
      "Three paper shapes were laid over each other, without turning them, and filled in black. Which of the shapes below was not used?",
    choice: trio(right),
    rule: `The black figure shows parts of the outlines of the other two. The ${SIDE[right]} shape fits nowhere inside it.`,
    width: ROW,
    height: 370,
    body:
      at(300, 112, placed.map((s) => polygon(s, { f: INK, w: 1 })).join("")) +
      tiles(142, (i) => at(90, 71, polygon(shapes[i]!)), 226),
    alt: "A flat black figure made of overlapping shapes. Below it are three outlined shapes of the same size.",
  };
});

/** A thin line drawing and its fat, painted-over version. */
export const paint = visual("paint", (rng) => {
  type Branch = { y: number; side: 1 | -1; dx: number; dy: number };
  const branch = (): Branch => ({
    y: rng.pick([-35, -5, 25, 50]),
    side: rng.next() < 0.5 ? 1 : -1,
    dx: rng.int(34, 48),
    dy: rng.pick([-28, 0, 24]),
  });
  const base = [branch(), branch()];
  const strokes = (branches: Branch[]): P[][] => [
    [
      [0, -70],
      [0, 80],
    ],
    ...branches.map((b): P[] => [
      [0, b.y],
      [b.side * b.dx, b.y + b.dy],
    ]),
  ];
  const variants = [
    base,
    [base[0]!, { ...base[1]!, side: -base[1]!.side as 1 | -1 }],
    rng.next() < 0.5
      ? [base[0]!, { ...base[1]!, dy: base[1]!.dy === 0 ? -28 : -base[1]!.dy }]
      : [base[0]!, { ...branch(), side: base[1]!.side }],
  ].map(strokes);
  const FAT = 15;
  const near = (p: P, lines: P[][]) =>
    lines.some((l) => toSegment(p, l[0]!, l[1]!) <= FAT);
  const differ = (a: P[][], b: P[][]) => {
    let [diff, area] = [0, 0];
    for (let x = -70; x <= 70; x += 5)
      for (let y = -100; y <= 110; y += 5) {
        const [p, q] = [near([x, y], a), near([x, y], b)];
        if (p !== q) diff += 1;
        if (p) area += 1;
      }
    return diff / area;
  };
  const pairs: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 2],
  ];
  if (pairs.some(([a, b]) => differ(variants[a]!, variants[b]!) < 0.12))
    return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const draw = (lines: P[][], w: number) =>
    lines.map((l) => line(l[0]!, l[1]!, { w })).join("");
  return {
    prompt:
      "Someone went over one of these thin drawings with a very fat brush, following every line. Which drawing is under the black paint?",
    choice: trio(right),
    rule: `The bumps on the paint are where the side lines of the ${SIDE[right]} drawing are. The other drawings have a side line in another place.`,
    width: ROW,
    height: 440,
    body:
      at(300, 98, draw(variants[0]!, FAT * 2)) +
      tiles(206, (i) => at(90, 100, draw(variants[order[i]!]!, 4)), 228),
    alt: "A thick black painted shape. Below it are three thin line drawings of a stem with two side lines.",
  };
});

/** Strokes on a clear sheet, folded top over bottom. */
export const seeThrough = visual("see-through", (rng) => {
  type Edge = [P, P];
  // A half sheet is 3 wide and 2 high; strokes run along its grid lines.
  const every: Edge[] = [
    ...range(9).map((i): Edge => {
      const [x, y] = [i % 3, Math.floor(i / 3)];
      return [
        [x, y],
        [x + 1, y],
      ];
    }),
    ...range(8).map((i): Edge => {
      const [x, y] = [i % 4, Math.floor(i / 4)];
      return [
        [x, y],
        [x, y + 1],
      ];
    }),
  ];
  const connected = () => {
    const picked = [rng.pick(every)];
    while (picked.length < 4) {
      const more = every.filter(
        (e) =>
          !picked.includes(e) &&
          picked.some((p) => p.some((a) => e.some((b) => key(a) === key(b)))),
      );
      picked.push(rng.pick(more));
    }
    return picked;
  };
  const [upper, lower] = [connected(), connected()];
  const flipY = (e: Edge[]) =>
    e.map((l) => l.map((p): P => [p[0], 2 - p[1]]) as Edge);
  const flipX = (e: Edge[]) =>
    e.map((l) => l.map((p): P => [3 - p[0], p[1]]) as Edge);
  const name = (e: Edge[]) =>
    [...new Set(e.map((l) => l.map(key).sort().join("|")))].sort().join(" ");
  const real = [...flipY(upper), ...lower];
  const results = [real, [...upper, ...lower], [...flipX(upper), ...lower]];
  if (new Set(results.map(name)).size < 3) return null;
  if (name(real).split(" ").length > 7) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const S = 44;
  const draw = (edges: Edge[]) =>
    edges
      .map(([a, b]) =>
        line([a[0] * S, a[1] * S], [b[0] * S, b[1] * S], { w: 6 }),
      )
      .join("");
  const half = (edges: Edge[]) =>
    squares(0, 0, 3, 2, S, "#dedede") + draw(edges);
  return {
    prompt:
      "The sheet is see-through, with lines on both halves. Fold the top half down over the bottom half, along the dashed line. What do you see?",
    choice: trio(right),
    rule: `Folding turns the top half upside down. Laid on the bottom half, its lines give the ${SIDE[right]} picture.`,
    width: ROW,
    height: 370,
    body:
      rect(218, 8, 164, 220, { f: "#fafafa", w: 2, r: 4 }) +
      at(234, 22, half(upper)) +
      line([206, 118], [394, 118], { d: "9 9", w: 2.5 }) +
      at(234, 126, half(lower)) +
      tiles(126, (i) => at(24, 19, half(results[order[i]!]!)), 240),
    alt: "A clear sheet with a dashed fold line across it and thick lines on both halves. Below it are three pictures of half sheets.",
  };
});

/** Squares drawn inside each other, each a little turned. */
export const nested = visual("nested", (rng) => {
  const count = rng.int(5, 8);
  let half = 148;
  let turn = rng.int(0, 89);
  let body = "";
  for (let i = 0; i < count; i += 1) {
    const corners = range(4).map((k): P => spin([half, 0], turn + k * 90));
    body += polygon(
      corners.map((p): P => [160 + p[0], 160 + p[1]]),
      { w: 3 },
    );
    const by = rng.int(8, 37);
    // The largest square that fits at the new angle, with a clear gap.
    const a = (by * Math.PI) / 180;
    half = half / (Math.cos(a) + Math.sin(a)) - 5;
    turn += by;
    if (half < 16) return null;
  }
  return {
    prompt: "How many squares are drawn here?",
    choice: counts(rng, count, "square", "squares"),
    rule: `There are ${count} squares, one inside the other.`,
    width: 320,
    height: 320,
    body,
    alt: "Squares drawn one inside the other, each turned a little.",
  };
});
