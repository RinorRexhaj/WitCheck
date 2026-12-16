/** Look closely: find the odd one, the longest one, the one that fits. */
import {
  at,
  blob,
  blobDifference,
  blobPoints,
  circle,
  dist,
  fixedOptions,
  INK,
  label,
  line,
  polygon,
  range,
  rect,
  ROW,
  scatter,
  shuffleOptions,
  SIDE,
  sign,
  SIGNS,
  spin,
  squares,
  tiles,
  trio,
  visual,
  type Blob,
  type P,
} from "./kit";

/** A near copy of a blob: one part of its edge is pushed in or out. */
function nudge(b: Blob, where: number, by: number): Blob {
  return b.map((v, i) => {
    const away = Math.abs(((i - where + 72) % 48) - 24) - 24;
    return v + by * Math.exp(-((away / 5) ** 2));
  });
}

/** Pebbles in exact pairs, and one without a twin. */
export const twinless = visual("twinless", (rng) => {
  const pairs = range(5).map(() => blob(rng, 0.2));
  if (
    pairs.some((a, i) =>
      pairs.some((b, j) => j > i && blobDifference(a, b) < 0.3),
    )
  )
    return null;
  const single = nudge(
    pairs[0]!,
    rng.int(0, 47),
    rng.next() < 0.5 ? -0.38 : 0.36,
  );
  if (pairs.some((p) => blobDifference(p, single) < 0.14)) return null;
  const stones = rng.shuffle([
    ...pairs.slice(0, 4).flatMap((p, i) => [
      { shape: p, name: i < 2 ? i + 1 : -1 },
      { shape: p, name: -1 },
    ]),
    { shape: single, name: 0 },
  ]);
  const letters = rng.shuffle(["P", "Q", "R"]);
  return {
    prompt:
      "Every pebble here has an exact twin, the same way up, except one. Which of the marked pebbles has no twin?",
    choice: shuffleOptions(rng, `Pebble ${letters[0]}`, [
      `Pebble ${letters[1]}`,
      `Pebble ${letters[2]}`,
    ]),
    rule: `Pebbles ${letters[1]} and ${letters[2]} each have an exact copy. Pebble ${letters[0]} only has a pebble that is nearly the same.`,
    width: 510,
    height: 336,
    body: stones
      .map((s, i) => {
        const c: P = [
          56 + (i % 5) * 99 + (i > 4 ? 50 : 0),
          92 + Math.floor(i / 5) * 152,
        ];
        return (
          polygon(blobPoints(s.shape, c, 33), { f: "#b5b5b5", w: 3 }) +
          (s.name < 0 ? "" : label(c[0], c[1], letters[s.name]!, 24))
        );
      })
      .join(""),
    alt: "Nine grey pebbles with uneven outlines. Three of them carry the letters P, Q and R.",
  };
});

const PLACES = [
  "Top left",
  "Top centre",
  "Top right",
  "Centre left",
  "In the centre",
  "Centre right",
  "Bottom left",
  "Bottom centre",
  "Bottom right",
];
/** Two trays; one biscuit has changed. */
export const biscuits = visual("biscuits", (rng) => {
  const before = range(9).map(() => blob(rng, 0.2));
  const changed = rng.int(0, 8);
  const after = before.map((b, i) =>
    i === changed
      ? nudge(b, rng.int(0, 47), rng.next() < 0.5 ? -0.36 : 0.34)
      : b,
  );
  const diff = blobDifference(before[changed]!, after[changed]!);
  if (diff < 0.13 || diff > 0.2) return null;
  const others = rng.shuffle(range(9).filter((i) => i !== changed));
  const tray = (shapes: Blob[]) =>
    rect(4, 4, 262, 262, { r: 14, w: 3 }) +
    shapes
      .map((b, i) =>
        polygon(
          blobPoints(b, [54 + (i % 3) * 81, 54 + Math.floor(i / 3) * 81], 25),
          { f: "#c4c4c4", w: 2.5 },
        ),
      )
      .join("");
  return {
    prompt:
      "Both trays hold the same biscuits in the same places, but one biscuit has a different shape now. Where is it?",
    choice: shuffleOptions(rng, PLACES[changed]!, [
      PLACES[others[0]!]!,
      PLACES[others[1]!]!,
    ]),
    rule: `The biscuit at "${PLACES[changed]!.toLowerCase()}" has a different outline in the second tray. The other eight are the same.`,
    width: 570,
    height: 270,
    body: tray(before) + at(300, 0, tray(after)),
    alt: "Two square trays side by side, each with nine uneven grey biscuits in three rows of three.",
  };
});

/** Bars standing along a wave; one is longer. */
export const waveBars = visual("wave-bars", (rng) => {
  const U = 18;
  const COUNT = 19;
  const x = (i: number) => 27 + i * 24;
  const phase = rng.next() * 6.28;
  const mid = (i: number) =>
    170 + Math.round(3.4 * Math.sin(i * 0.62 + phase) * 2) * (U / 2);
  const slope = (i: number) => Math.abs(mid(i + 1) - mid(i - 1));
  const inner = range(COUNT).slice(2, -2);
  const steep = inner.filter((i) => slope(i) > 2.6 * U);
  const flat = inner.filter((i) => slope(i) < 1.1 * U);
  if (!steep.length || flat.length < 2) return null;
  const longest = rng.pick(steep);
  const [a, b] = rng.shuffle(flat);
  const named = [longest, a!, b!].sort((p, q) => p - q);
  if (named.some((v, i) => i > 0 && v - named[i - 1]! < 2)) return null;
  const length = (i: number) => (i === longest ? 5 : 4) * U;
  const right = named.indexOf(longest);
  return {
    prompt:
      "Upright bars stand along a wave. Which of the marked bars is really the longest?",
    choice: fixedOptions(["Bar P", "Bar Q", "Bar R"], right),
    rule: `Bar ${"PQR"[right]} is 5 squares long. All the others are 4.`,
    width: 486,
    height: 344,
    body:
      squares(9, 8, 26, 17, U, "#e4e4e4") +
      range(COUNT)
        .map((i) =>
          line([x(i), mid(i) - length(i) / 2], [x(i), mid(i) + length(i) / 2], {
            w: 5,
          }),
        )
        .join("") +
      named.map((i, k) => label(x(i), 330, "PQR"[k]!, 20)).join(""),
    alt: "Upright bars along a wave on squared paper. Three of them are marked P, Q and R below.",
  };
});

/** Ropes wound round poles; one winds the other way. */
export const vines = visual("vines", (rng) => {
  const right = rng.int(0, 2);
  const hand = rng.next() < 0.5 ? 1 : -1;
  const tilts = rng.shuffle([
    rng.int(-40, -20),
    rng.int(20, 40),
    rng.pick([180, 160, 200]),
  ]);
  const gaps = range(3).map(() => rng.int(20, 27));
  return {
    prompt:
      "A rope is wound round each pole. On which pole is it wound the other way round from the other two?",
    choice: trio(right),
    rule: `Tilt your head so each pole stands upright. On the ${SIDE[right]} pole the rope rises the other way.`,
    width: ROW,
    height: 220,
    body: tiles(220, (i) => {
      const way = i === right ? -hand : hand;
      const gap = gaps[i]!;
      const loops = range(Math.floor(132 / gap))
        .map((k) => {
          const y = -66 + k * gap + gap / 2;
          return (
            line([-17, y + way * 8], [17, y - way * 8], { w: 11 }) +
            line([-17, y + way * 8], [17, y - way * 8], { w: 5, s: "#fff" })
          );
        })
        .join("");
      return at(
        90,
        110,
        rect(-13, -84, 26, 168, { f: "#cfcfcf", r: 4 }) +
          circle([0, -86], 13, { f: "#fff" }) +
          loops,
        tilts[i],
      );
    }),
    alt: "Three grey poles with a round knob at one end, each with a white rope wound round it. The poles lean in different ways.",
  };
});

/** Three rulers; one is wrong. */
export const rulers = visual("rulers", (rng) => {
  const right = rng.int(0, 2);
  const honest = rng.shuffle(["from3", "turned"] as const);
  const fault = rng.pick(["skip", "double", "gap"] as const);
  const missing = rng.int(4, 6);
  const draw = (kind: "from3" | "turned" | "skip" | "double" | "gap") => {
    const marks = range(9).map((i) => ({ x: 34 + i * 54, v: i + 1 }));
    if (kind === "from3") for (const m of marks) m.v += 2;
    if (kind === "skip") for (const m of marks) if (m.v >= missing) m.v += 1;
    if (kind === "double") for (const m of marks) if (m.v >= missing) m.v -= 1;
    if (kind === "gap") marks[missing - 1]!.x += 17;
    const body =
      rect(4, 4, 492, 70, { f: "#fff", r: 5 }) +
      marks
        .map(
          (m) =>
            line([m.x, 4], [m.x, 30], { w: 3 }) +
            label(m.x, 51, String(m.v), 22),
        )
        .join("") +
      marks
        .slice(1)
        .map((m, i) => {
          const half = (marks[i]!.x + m.x) / 2;
          return line([half, 4], [half, 18], { w: 2 });
        })
        .join("");
    return kind === "turned" ? at(500, 78, body, 180) : body;
  };
  const kinds = range(3).map((i) =>
    i === right ? fault : honest[i < right ? i : i - 1]!,
  );
  const why = {
    skip: `jumps over the number ${missing}`,
    double: `has the number ${missing - 1} twice`,
    gap: `has uneven gaps around the number ${missing}`,
  }[fault];
  return {
    prompt: "One of these rulers was made wrong. Which one can't be trusted?",
    choice: fixedOptions(
      ["The top ruler", "The second ruler", "The bottom ruler"],
      right,
    ),
    rule: `The ${["top", "second", "bottom"][right]} ruler ${why}. A ruler that starts at 3 or lies upside down still measures well.`,
    width: 500,
    height: 278,
    body: kinds.map((k, i) => at(0, i * 100, draw(k))).join(""),
    alt: "Three rulers, one above the other, with marks and numbers.",
  };
});

/** People with hats in front of level lines. */
export const hats = visual("hats", (rng) => {
  const U = 22;
  const heads = range(3).map(() => rng.int(3, 7));
  const sizes = rng.shuffle([2, 3, 4]);
  const right = sizes.indexOf(4);
  const tops = heads.map((h, i) => h + sizes[i]!);
  // The highest top belongs to someone else.
  if (tops.some((t, i) => i !== right && t <= tops[right]!)) {
    if (!tops.some((t, i) => i !== right && t > tops[right]!)) return null;
  }
  if (Math.max(...tops) > 10) return null;
  const y = (v: number) => 262 - v * U;
  return {
    prompt:
      "Who wears the tallest hat? Compare only the black hats, from brim to top, not how high they reach.",
    choice: fixedOptions(
      ["The first person", "The second person", "The third person"],
      right,
    ),
    rule: `The hats are ${sizes.join(", ")} lines tall. The ${["first", "second", "third"][right]} is the tallest, though another reaches higher.`,
    width: 420,
    height: 272,
    body:
      range(12)
        .map((i) => line([8, y(i)], [412, y(i)], { s: "#cfcfcf", w: 1.5 }))
        .join("") +
      heads
        .map((h, i) => {
          const x = 80 + i * 130;
          return (
            rect(x - 22, y(h) + 2 * U, 44, (h - 2) * U, { f: "#fff", r: 8 }) +
            circle([x, y(h) + U], U, { f: "#fff" }) +
            rect(x - 19, y(tops[i]!), 38, sizes[i]! * U, { f: INK, w: 1 }) +
            line([x - 36, y(h)], [x + 36, y(h)], { w: 6 })
          );
        })
        .join(""),
    alt: "Three people of different heights wear black hats, in front of evenly spaced level lines.",
  };
});

/** Copies of a lopsided arrow; in one group a copy was turned. */
export const slid = visual("slid", (rng) => {
  const right = rng.int(0, 2);
  const flag: P[] = [
    [-6, 34],
    [-6, -34],
    [26, -18],
    [4, -6],
    [4, 34],
  ];
  const groups = range(3).map((i) => {
    const angle = rng.int(0, 359);
    const odd = rng.int(0, 2);
    const by = rng.pick([-20, -17, 17, 20]);
    const spots = [
      [48 + rng.int(-6, 8), 62 + rng.int(-10, 12)],
      [130 + rng.int(-8, 6), 78 + rng.int(-14, 14)],
      [84 + rng.int(-14, 14), 160 + rng.int(-8, 10)],
    ] as P[];
    return spots.map((c, k) => ({
      c,
      angle: i === right && k === odd ? angle + by : angle,
    }));
  });
  return {
    prompt:
      "In two of these groups the copies were only slid to new places. In one group a copy was also turned a little. Which group?",
    choice: trio(right),
    rule: `In the ${SIDE[right]} group one flag leans differently from its two copies.`,
    width: ROW,
    height: 218,
    body: tiles(218, (i) =>
      groups[i]!.map((g) =>
        at(g.c[0], g.c[1], polygon(flag, { f: "#b5b5b5" }), g.angle),
      ).join(""),
    ),
    alt: "Three groups, each with three equal grey flags.",
  };
});

const BEADS = [INK, "#fff", "#a8a8a8"];
/** A closed necklace and three short strings. */
export const necklace = visual("necklace", (rng) => {
  const COUNT = 11;
  const ring = range(COUNT).map(() => rng.int(0, 2));
  const has = (s: number[]) =>
    range(COUNT).some((start) =>
      [1, -1].some((way) =>
        s.every((v, k) => ring[(start + way * k + COUNT * 2) % COUNT] === v),
      ),
    );
  const cut = () => {
    const start = rng.int(0, COUNT - 1);
    const way = rng.next() < 0.5 ? 1 : -1;
    return range(5).map((k) => ring[(start + way * k + COUNT * 2) % COUNT]!);
  };
  const good = [cut(), cut()];
  // Two neighbouring beads of a real piece swapped: almost right.
  const bad = cut();
  const k = rng.int(0, 3);
  [bad[k], bad[k + 1]] = [bad[k + 1]!, bad[k]!];
  if (has(bad) || good[0]!.join() === good[1]!.join()) return null;
  if (good.some((s) => new Set(s).size < 3) || new Set(bad).size < 3)
    return null;
  const right = rng.int(0, 2);
  const strings = range(3).map((i) =>
    i === right ? bad : good[i < right ? i : i - 1]!,
  );
  const bead = (p: P, v: number) => circle(p, 14, { f: BEADS[v] });
  return {
    prompt:
      "Which of the short strings can't be cut out of this closed necklace, whichever way round you hold it?",
    choice: trio(right),
    rule: `The other two can be found on the necklace, read one way or the other. The ${SIDE[right]} string is nowhere on it.`,
    width: ROW,
    height: 344,
    body:
      circle([300, 124], 102, { w: 3 }) +
      ring
        .map((v, i) => {
          const a = (i / COUNT) * Math.PI * 2 - Math.PI / 2;
          return bead([300 + 102 * Math.cos(a), 124 + 102 * Math.sin(a)], v);
        })
        .join("") +
      tiles(
        84,
        (i) =>
          line([10, 42], [170, 42], { w: 3 }) +
          strings[i]!.map((v, b) => bead([26 + b * 32, 42], v)).join(""),
        256,
      ),
    alt: "A round necklace of black, white and grey beads. Below it are three strings of five beads.",
  };
});

/** A repeating ribbon with one printing mistake. */
export const ribbon = visual("ribbon", (rng) => {
  const COUNT = 18;
  const kinds = ["ring", "dot", "cross", "bar"] as const;
  const unit = range(rng.int(4, 5)).map(() => rng.int(0, 3));
  if (new Set(unit).size < 3) return null;
  const row = range(COUNT).map((i) => unit[i % unit.length]!);
  const wrong = rng.int(5, 14);
  row[wrong] = (row[wrong]! + rng.int(1, 3)) % 4;
  // Only one change may repair the ribbon, whatever the repeat is.
  const repairs = new Set<number>();
  for (let size = 2; size <= 6; size += 1)
    for (let p = 0; p < COUNT; p += 1)
      for (let v = 0; v < 4; v += 1) {
        const fixed = row.map((r, i) => (i === p ? v : r));
        if (fixed.every((r, i) => i < size || r === fixed[i - size]))
          repairs.add(p);
      }
  if (repairs.size !== 1 || !repairs.has(wrong)) return null;
  const others = rng
    .shuffle([wrong - 3, wrong - 2, wrong - 1, wrong + 1, wrong + 2, wrong + 3])
    .slice(0, 2);
  const draw = (v: number, [x, y]: P) =>
    ({
      ring: circle([x, y], 11, { w: 4 }),
      dot: circle([x, y], 11, { f: INK }),
      cross:
        line([x - 10, y - 10], [x + 10, y + 10], { w: 5 }) +
        line([x + 10, y - 10], [x - 10, y + 10], { w: 5 }),
      bar: line([x, y - 12], [x, y + 12], { w: 7 }),
    })[kinds[v]!];
  return {
    prompt:
      "This ribbon repeats the same few signs again and again, but the printer made one mistake. At which number is it?",
    choice: shuffleOptions(rng, `Number ${wrong + 1}`, [
      `Number ${others[0]! + 1}`,
      `Number ${others[1]! + 1}`,
    ]),
    rule: `The ribbon repeats every ${unit.length} signs. Only number ${wrong + 1} breaks the pattern.`,
    width: 470,
    height: 194,
    body: [0, 1]
      .map((r) =>
        at(
          0,
          r * 96,
          rect(6, 6, 458, 54, { r: 3, w: 2 }) +
            range(9)
              .map(
                (c) =>
                  draw(row[r * 9 + c]!, [35 + c * 50, 33]) +
                  label(35 + c * 50, 76, String(r * 9 + c + 1), 15, 500),
              )
              .join(""),
        ),
      )
      .join(""),
    alt: "Eighteen simple signs in two numbered rows, read like a line of text.",
  };
});

/** A slanted line passes behind a block. */
export const behindBlock = visual("behind-block", (rng) => {
  const slope = rng.pick([-1, 1]) * (0.62 + rng.next() * 0.4);
  const [X0, X1, W] = [165, 315, 480];
  const enter = slope > 0 ? rng.int(95, 130) : rng.int(190, 225);
  const leave = enter + slope * (X1 - X0);
  const right = rng.int(0, 2);
  const GAP = 30;
  const starts = range(3).map((i) => leave + (i - right) * GAP);
  const run = 130;
  const ends = [enter - slope * run, ...starts.map((y) => y + slope * run)];
  if ([...starts, ...ends].some((y) => y < 10 || y > 310)) return null;
  return {
    prompt:
      "A straight line goes behind the grey block. Which of the lines on the other side is its continuation?",
    choice: fixedOptions(
      ["The top line", "The line in between", "The bottom line"],
      right,
    ),
    rule: `Lay a ruler along the line before the block: it meets the ${["top", "line in between, not the top", "bottom"][right]} ${right === 1 ? "or the bottom one" : "line"}.`,
    width: W,
    height: 320,
    body:
      line([X0 - run, enter - slope * run], [X0, enter], { w: 4 }) +
      starts
        .map((y) => line([X1, y], [X1 + run, y + slope * run], { w: 4 }))
        .join("") +
      rect(X0, 6, X1 - X0, 308, { f: "#c9c9c9", w: 2 }),
    alt: "A slanted line runs behind a wide grey block. Three parallel slanted lines come out on the other side.",
  };
});

/** An oval used as a pointer. */
export const pointer = visual("pointer", (rng) => {
  const turn = rng.int(0, 359);
  const c: P = [150 + rng.int(0, 180), 120 + rng.int(0, 120)];
  const decoys = rng.pick([
    [-15, 15],
    [-15, -30],
    [15, 30],
  ]);
  const spot = (angle: number, r: number): P => {
    const q = spin([r, 0], angle);
    return [c[0] + q[0], c[1] + q[1]];
  };
  const spots = [
    spot(turn, rng.int(175, 235)),
    spot(turn + decoys[0]!, rng.int(165, 235)),
    spot(turn + decoys[1]!, rng.int(165, 235)),
  ];
  if (spots.some((p) => p[0] < 24 || p[0] > 456 || p[1] < 24 || p[1] > 336))
    return null;
  if (spots.some((a, i) => spots.some((b, j) => j > i && dist(a, b) < 42)))
    return null;
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  const [dx, dy] = spin([1, 0], turn);
  const egg = range(48).map((i): P => {
    const a = (i / 48) * Math.PI * 2;
    const [u, v] = [52 * Math.cos(a), 19 * Math.sin(a)];
    return [c[0] + u * dx - v * dy, c[1] + u * dy + v * dx];
  });
  return {
    prompt:
      "Imagine a straight line through this oval lengthways, going on and on. Which sign does it hit?",
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `The long axis of the oval runs straight to the ${signs[0]}. The other two are at least 15 degrees off.`,
    width: 480,
    height: 360,
    body:
      polygon(egg, { f: "#cfcfcf", w: 3 }) +
      scatter(spots.map((p, i) => [p, sign(signs[i]!, p, 14)])),
    alt: "A slim grey oval, tilted, with three signs some way off to one side of it.",
  };
});

/** Three groups of four dots; one is a perfect square. */
export const squareDots = visual("square-dots", (rng) => {
  const [COLS, ROWS, S] = [12, 9, 38];
  const taken: P[] = [];
  const corners = (perfect: boolean): P[] | null => {
    const [a, b] = [rng.int(1, 4), rng.int(1, 4)];
    if (a === b || a + b < 4) return null;
    const o: P = [rng.int(0, COLS), rng.int(0, ROWS)];
    const four: P[] = [
      o,
      [o[0] + a, o[1] + b],
      [o[0] + a - b, o[1] + b + a],
      [o[0] - b, o[1] + a],
    ];
    if (!perfect) {
      // Two neighbouring corners slide the same way: still neat, not square.
      const k = rng.int(0, 3);
      const by: P = rng.pick([
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as P[]);
      for (const i of [k, (k + 1) % 4])
        four[i] = [four[i]![0] + by[0], four[i]![1] + by[1]];
    }
    const sides = range(4).map((i) => dist(four[i]!, four[(i + 1) % 4]!));
    const across = [dist(four[0]!, four[2]!), dist(four[1]!, four[3]!)];
    const square =
      Math.max(...sides) - Math.min(...sides) < 1e-6 &&
      Math.abs(across[0]! - across[1]!) < 1e-6;
    if (square !== perfect || Math.min(...sides) < 2.2) return null;
    for (const p of four) {
      if (p[0] < 0 || p[0] > COLS || p[1] < 0 || p[1] > ROWS) return null;
      if (taken.some((q) => dist(p, q) < 1)) return null;
    }
    taken.push(...four);
    return four;
  };
  const right = rng.int(0, 2);
  const groups = range(3).map((i) => corners(i === right));
  if (groups.some((g) => !g)) return null;
  const draw = [
    (p: P) => circle(p, 10, { f: INK }),
    (p: P) => circle(p, 10, { f: "#fff", w: 4 }),
    (p: P) =>
      line([p[0] - 9, p[1] - 9], [p[0] + 9, p[1] + 9], { w: 5 }) +
      line([p[0] + 9, p[1] - 9], [p[0] - 9, p[1] + 9], { w: 5 }),
  ];
  return {
    prompt:
      "Three kinds of marks, four of each. Which four are the corners of a perfect square?",
    choice: fixedOptions(["The black dots", "The rings", "The crosses"], right),
    rule: `The four ${["black dots", "rings", "crosses"][right]} have equal sides and equal diagonals. The other groups are slanted or stretched.`,
    width: COLS * S + 36,
    height: ROWS * S + 36,
    body:
      squares(18, 18, COLS, ROWS, S, "#dcdcdc") +
      groups
        .map((g, i) =>
          g!.map((p) => draw[i]!([18 + p[0] * S, 18 + p[1] * S])).join(""),
        )
        .join(""),
    alt: "Squared paper with four filled marks, four open round marks and four x-shaped marks at grid points.",
  };
});
