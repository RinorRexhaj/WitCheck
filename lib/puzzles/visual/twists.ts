/**
 * Puzzles that need two changes at once, or a left and right that turn with
 * you. Built like the ones Haiku 5.5 got wrong most (apple, vines, way-back,
 * biscuits): easy to see, hard to work out from a description.
 */
import {
  at,
  blob,
  blobDifference,
  blobPoints,
  circle,
  dist,
  fixedOptions,
  GREY,
  INK,
  key,
  label,
  line,
  polygon,
  polyline,
  range,
  rect,
  ROW,
  shapeKey,
  shuffleOptions,
  SIDE,
  sign,
  spin,
  step,
  tiles,
  toSegment,
  trio,
  visual,
  type Blob,
  type Cell,
  type P,
} from "./kit";

const DARK = "#4d4d4d";
const MID = "#b3b3b3";

/** A rubber stamp: the print is mirrored, and the cut-away part stays white. */
export const stamp = visual("stamp", (rng) => {
  const N = 4;
  const cut = range(N * N).map(() => rng.next() < 0.5);
  const count = cut.filter(Boolean).length;
  if (count < 6 || count > 10) return null;
  const mirror = (s: boolean[]) =>
    s.map((_, i) => s[Math.floor(i / N) * N + (N - 1 - (i % N))]!);
  const swap = (s: boolean[]) => s.map((v) => !v);
  // Black in the print: what was left standing, seen the other way round.
  const options = [swap(mirror(cut)), swap(cut), mirror(cut)];
  const differ = (a: boolean[], b: boolean[]) =>
    a.filter((v, i) => v !== b[i]).length;
  if (differ(cut, mirror(cut)) < 6) return null;
  if (differ(options[1]!, options[2]!) < 5) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const grid = (s: boolean[], size: number, fill: string) =>
    s
      .map((v, i) =>
        rect((i % N) * size, Math.floor(i / N) * size, size, size, {
          f: v ? fill : "#fff",
          s: GREY,
          w: 1,
        }),
      )
      .join("") + rect(0, 0, N * size, N * size, { w: 3 });
  return {
    prompt:
      "This is the rubber side of a stamp. The grey squares are cut out, so only the white squares leave black ink. You press it on paper. What does the print look like?",
    choice: trio(right),
    rule: `A print is the mirror image of its stamp, and it is black where the stamp is white. Only the ${SIDE[right]} picture is both.`,
    width: ROW,
    height: 340,
    body:
      at(232, 12, grid(cut, 34, MID)) +
      tiles(172, (i) => at(34, 30, grid(options[order[i]!]!, 28, INK)), 164),
    alt: "The rubber side of a square stamp, divided into sixteen small squares, some white and some grey. Below it are three prints in black and white.",
  };
});

/** Three paper shapes, turned over as one pile. */
export const turnOver = visual("turn-over", (rng) => {
  const R = 33;
  type Piece = { kind: number; c: P };
  const shape = (kind: number): P[] =>
    kind === 0
      ? range(40).map((i) => spin([R, 0], i * 9))
      : kind === 1
        ? [
            [-R * 0.9, -R * 0.9],
            [R * 0.9, -R * 0.9],
            [R * 0.9, R * 0.9],
            [-R * 0.9, R * 0.9],
          ]
        : [
            [0, -R * 1.15],
            [R * 1.15, R * 0.85],
            [-R * 1.15, R * 0.85],
          ];
  const fills = [DARK, MID, "#fff"];
  const pile: Piece[] = rng.shuffle([0, 1, 2]).map((kind) => ({
    kind,
    c: [rng.int(-36, 36), rng.int(-30, 30)],
  }));
  // Every two pieces overlap clearly, and none is nearly hidden.
  const gaps = [
    dist(pile[0]!.c, pile[1]!.c),
    dist(pile[1]!.c, pile[2]!.c),
    dist(pile[0]!.c, pile[2]!.c),
  ];
  if (gaps.some((g) => g < 32 || g > 50)) return null;
  const flip = (s: Piece[]) =>
    s.map((p): Piece => ({ ...p, c: [-p.c[0], p.c[1]] }));
  // The mirror image looks different: some piece moves well to the side.
  const sideways = Math.max(...pile.map((p) => Math.abs(p.c[0])));
  const middle = pile.reduce((s, p) => s + p.c[0], 0) / 3;
  if (sideways < 22 || Math.abs(middle) > 6) return null;
  const xs = pile.map((p) => p.c[0]).sort((a, b) => a - b);
  if (xs[1]! - xs[0]! < 12 || xs[2]! - xs[1]! < 12) return null;
  const options = [flip([...pile].reverse()), flip(pile), [...pile].reverse()];
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const draw = (s: Piece[], scale: number) =>
    s
      .map((p) =>
        polygon(
          shape(p.kind).map((q): P => [
            (q[0] + p.c[0]) * scale,
            (q[1] + p.c[1]) * scale,
          ]),
          { f: fills[p.kind], w: 3 },
        ),
      )
      .join("");
  return {
    prompt:
      "Three paper shapes are glued on top of each other. You turn the whole pile over, like a page in a book. What do you see now?",
    choice: trio(right),
    rule: `Turned over, left and right change places and the bottom shape comes out on top. Only the ${SIDE[right]} picture shows both.`,
    width: ROW,
    height: 372,
    body:
      at(300, 94, draw(pile, 1.12)) +
      tiles(180, (i) => at(90, 90, draw(options[order[i]!]!, 1)), 188),
    alt: "A dark circle, a grey square and a white triangle of paper, partly covering each other. Below are three more piles of the same shapes.",
  };
});

/** Things beside a winding road: which are on your left? */
export const roadside = visual("roadside", (rng) => {
  const S = 62;
  let d = rng.int(0, 3);
  let here: Cell = [0, 0];
  const corners: Cell[] = [here];
  const seen = new Set([key(here)]);
  const turns = range(3).map(() => (rng.next() < 0.5 ? 1 : 3));
  const ways: number[] = [];
  for (let leg = 0; leg < 4; leg += 1) {
    ways.push(d % 4);
    for (let s = rng.int(2, 3); s > 0; s -= 1) {
      here = step(here, d);
      if (seen.has(key(here))) return null;
      seen.add(key(here));
    }
    corners.push(here);
    d += turns[leg] ?? 0;
  }
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
  if (w > 7 || h > 5) return null;
  const points = corners.map((c): P => [
    62 + (c[0] - x0) * S,
    62 + (c[1] - y0) * S,
  ]);
  const NAMES = ["ring", "square", "triangle"] as const;
  const legs = rng.shuffle([0, 1, 2, 3]).slice(0, 3);
  // Beside the middle of a leg; `left` is as seen walking from star to house.
  const marks = NAMES.map((name, i) => {
    const leg = legs[i]!;
    const [a, b] = [points[leg]!, points[leg + 1]!];
    const side = rng.next() < 0.5 ? 1 : -1;
    const along: P = [(b[0] - a[0]) / dist(a, b), (b[1] - a[1]) / dist(a, b)];
    // To the right of the way out when side is 1, so left on the way back.
    const c: P = [
      (a[0] + b[0]) / 2 - along[1] * side * 33,
      (a[1] + b[1]) / 2 + along[0] * side * 33,
    ];
    return { name, leg, c, left: side === 1 };
  });
  for (const m of marks) {
    for (const leg of range(4))
      if (leg !== m.leg && toSegment(m.c, points[leg]!, points[leg + 1]!) < 44)
        return null;
    if (marks.some((o) => o !== m && dist(o.c, m.c) < 44)) return null;
    if ([points[0]!, points[4]!].some((e) => dist(e, m.c) < 44)) return null;
  }
  const words = (names: readonly string[]) =>
    names.length === 1
      ? `Only the ${names[0]}`
      : `The ${names[0]} and the ${names[1]}`;
  const left = marks.filter((m) => m.left).map((m) => m.name);
  if (left.length === 0 || left.length === 3) return null;
  const out = marks.filter((m) => !m.left).map((m) => m.name);
  const third = rng.pick(left.length === 1 ? out : left);
  // On the page the road turns: "left" isn't simply the left of the picture.
  const onPage = marks.filter((m) => {
    const [a, b] = [points[m.leg]!, points[m.leg + 1]!];
    return m.c[0] < (a[0] + b[0]) / 2 - 5;
  });
  if (onPage.length === left.length && onPage.every((m) => m.left)) return null;
  const mark = (name: (typeof NAMES)[number], c: P) =>
    name === "ring"
      ? circle(c, 12, { w: 5 })
      : name === "square"
        ? rect(c[0] - 12, c[1] - 12, 24, 24, { f: INK })
        : polygon(
            [
              [c[0], c[1] - 14],
              [c[0] + 14, c[1] + 11],
              [c[0] - 14, c[1] + 11],
            ],
            { f: "#fff", w: 4 },
          );
  return {
    prompt:
      "You walk along this road from the star to the house. Which of the three signs beside the road do you pass on your left?",
    choice: shuffleOptions(rng, words(left), [
      words(out),
      words([third]) === words(left) || words([third]) === words(out)
        ? words([NAMES.find((v) => v !== left[0] && v !== out[0])!])
        : words([third]),
    ]),
    rule: `Turn the picture so that you walk upwards on each stretch. On your left: ${left.join(" and ")}.`,
    width: w * S + 124,
    height: h * S + 124,
    body:
      polyline(points, { w: 22, s: "#d0d0d0" }) +
      sign("house", points[0]!, 17) +
      sign("star", points[4]!, 17) +
      marks.map((m) => mark(m.name, m.c)).join(""),
    alt: "A road with three square corners between a house and a star. A ring, a square and a triangle stand beside it.",
  };
});

/** A row of houses and their reflection; one reflection is wrong. */
export const lake = visual("lake", (rng) => {
  const COUNT = 7;
  const W = 62;
  const houses = range(COUNT).map(() => ({
    h: rng.int(44, 104),
    roof: rng.int(0, 2),
    shade: rng.pick([DARK, MID, "#fff"]),
  }));
  if (houses.some((b, i) => i && Math.abs(b.h - houses[i - 1]!.h) < 10))
    return null;
  const places = rng
    .shuffle(range(COUNT))
    .slice(0, 3)
    .sort((a, b) => a - b);
  if (places.some((p, i) => i && p - places[i - 1]! < 2)) return null;
  const right = rng.int(0, 2);
  const wrong = places[right]!;
  const by = (rng.next() < 0.5 ? -1 : 1) * rng.int(17, 22);
  const other = houses[wrong]!.h + by;
  if (other < 40 || other > 118) return null;
  const house = (
    x: number,
    h: number,
    roof: number,
    shade: string,
    up: 1 | -1,
  ) => {
    const y = -up * h;
    const top: P[] =
      roof === 0
        ? [
            [x + 4, y],
            [x + W - 4, y],
          ]
        : roof === 1
          ? [
              [x + 4, y],
              [x + W / 2, y - up * 24],
              [x + W - 4, y],
            ]
          : [
              [x + 4, y - up * 20],
              [x + W - 4, y],
            ];
    return polygon([[x + 4, 0], ...top, [x + W - 4, 0]], { f: shade, w: 2.5 });
  };
  const X = 28;
  return {
    prompt:
      "Seven houses stand at the edge of still water. One of the marked houses has a wrong reflection. Which one?",
    choice: fixedOptions(["House P", "House Q", "House R"], right),
    rule: `Every house and its reflection are equally tall, except house ${"PQR"[right]}: its reflection is too ${by > 0 ? "tall" : "short"}.`,
    width: COUNT * W + 56,
    height: 320,
    body:
      at(
        X,
        146,
        houses
          .map(
            (b, i) =>
              house(i * W, b.h, b.roof, b.shade, 1) +
              house(i * W, i === wrong ? other : b.h, b.roof, b.shade, -1),
          )
          .join("") + line([-16, 0], [COUNT * W + 16, 0], { w: 6 }),
      ) +
      places
        .map((p, i) => label(X + p * W + W / 2, 310, "PQR"[i]!, 22))
        .join(""),
    alt: "Seven houses of different heights on a line, and the same houses upside down below it. Three are marked P, Q and R.",
  };
});

/** The second tray is turned half way round; one biscuit has changed. */
export const turnedTray = visual("turned-tray", (rng) => {
  const shapes = range(4).map(() => blob(rng, 0.22));
  // Shapes that look much the same turned round would not need turning.
  const half = (b: Blob): Blob => b.map((_, i) => b[(i + 24) % 48]!);
  if (shapes.some((b) => blobDifference(b, half(b)) < 0.3)) return null;
  // Nothing touches its neighbour or the edge of the tray.
  if (shapes.some((b) => Math.max(...b) > 1.55)) return null;
  const changed = rng.int(0, 3);
  const where = rng.int(0, 47);
  const by = rng.next() < 0.5 ? -0.5 : 0.6;
  const other = shapes[changed]!.map((v, i) => {
    const away = Math.min(Math.abs(i - where), 48 - Math.abs(i - where));
    return v + by * Math.exp(-((away / 5.5) ** 2));
  });
  const diff = blobDifference(shapes[changed]!, other);
  if (Math.max(...other) > 1.7) return null;
  if (diff < 0.27 || diff > 0.42 || Math.min(...other) < 0.3) return null;
  const LETTERS = ["P", "Q", "R", "S"];
  const places: P[] = [
    [70, 70],
    [186, 70],
    [70, 186],
    [186, 186],
  ];
  const frame = rect(4, 4, 248, 248, { r: 14, w: 3 });
  const tray = (all: Blob[], letters: boolean) =>
    all
      .map(
        (b, i) =>
          polygon(blobPoints(b, places[i]!, 33), { f: "#d0d0d0", w: 3 }) +
          (letters ? label(places[i]![0], places[i]![1], LETTERS[i]!, 20) : ""),
      )
      .join("");
  const after = shapes.map((b, i) => (i === changed ? other : b));
  const wrong = rng.shuffle(range(4).filter((i) => i !== changed)).slice(0, 2);
  const shown = [changed, ...wrong].sort((a, b) => a - b);
  return {
    prompt:
      "The left tray was turned half way round on the table, and now looks like the right one. But one biscuit has a different shape now. Which one was it on the left tray?",
    choice: fixedOptions(
      shown.map((i) => `Biscuit ${LETTERS[i]}`) as [string, string, string],
      shown.indexOf(changed),
    ),
    rule: `Turn the right tray back: three biscuits are the same as before, and biscuit ${LETTERS[changed]} isn't.`,
    width: 560,
    height: 256,
    body:
      frame +
      tray(shapes, true) +
      at(300, 0, frame + at(256, 256, tray(after, false), 180)),
    alt: "Two square trays side by side, each with four uneven grey biscuits. On the left tray they are marked P, Q, R and S.",
  };
});

/** Whirls with bent arms; one is bent the other way. */
export const whirls = visual("whirls", (rng) => {
  const right = rng.int(0, 2);
  const hand = rng.next() < 0.5 ? 1 : -1;
  const arms = rng.shuffle([3, 4, 5]);
  const turns = range(3).map(() => rng.int(0, 119));
  const bends = range(3).map(() => rng.int(80, 130));
  const inward = rng.next() < 0.5;
  return {
    prompt:
      "Imagine each of these whirls spinning so that its arms trail behind. Which one spins the other way from the other two?",
    choice: trio(right),
    rule: `Follow an arm from the middle outwards: on the ${SIDE[right]} whirl it bends the other way.`,
    width: ROW,
    height: 200,
    body: tiles(200, (i) => {
      const way = i === right ? -hand : hand;
      const arm = range(25).map((k) =>
        spin(
          [8 + k * 2.5, 0],
          way * bends[i]! * (inward ? (k / 24) ** 0.7 : (k / 24) ** 1.3),
        ),
      );
      return at(
        90,
        100,
        range(arms[i]!)
          .map((k) => at(0, 0, polyline(arm, { w: 9 }), (360 / arms[i]!) * k))
          .join("") + circle([0, 0], 13, { f: "#fff", w: 5 }),
        turns[i],
      );
    }),
    alt: "Three whirls with three, four and five bent arms, in some order.",
  };
});

/** A wall socket and three plugs, seen from the side of their pins. */
export const socket = visual("socket", (rng) => {
  const N = 3;
  const cells = rng
    .shuffle(range(N * N))
    .slice(0, 4)
    .map((i): Cell => [i % N, Math.floor(i / N)]);
  const norm = (s: readonly Cell[]): string[] =>
    range(4).map((q) =>
      shapeKey(
        s.map(([x, y]): Cell => {
          let c: Cell = [x - 1, y - 1];
          for (let i = 0; i < q; i += 1) c = [-c[1], c[0]];
          return c;
        }),
      ),
    );
  const mirrored = cells.map(([x, y]): Cell => [N - 1 - x, y]);
  // It matters which way round it is.
  if (norm(cells).includes(norm(mirrored)[0]!)) return null;
  // A near copy of the right plug: one pin has moved a place.
  const moved = rng.int(0, 3);
  const near = mirrored.map((c, i): Cell =>
    i === moved ? step(c, rng.int(0, 3)) : c,
  );
  if (near.some(([x, y]) => x < 0 || y < 0 || x >= N || y >= N)) return null;
  if (new Set(near.map(key)).size < 4) return null;
  if (norm(near).some((k) => [...norm(cells), ...norm(mirrored)].includes(k)))
    return null;
  const options = [mirrored, cells, near];
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  const quarter = range(3).map(() => rng.int(0, 3) * 90);
  const face = (s: readonly Cell[], pin: boolean) =>
    circle([0, 0], 68, { f: pin ? "#d9d9d9" : "#fff", w: 4 }) +
    s
      .map(([x, y]) =>
        circle([(x - 1) * 32, (y - 1) * 32], pin ? 10 : 9, {
          f: pin ? "#fff" : INK,
          w: pin ? 4 : 3,
        }),
      )
      .join("");
  return {
    prompt:
      "At the top is a wall socket with four black holes. Below are three plugs, with their white pins pointing at you. You pick one up, turn its pins to the wall and push it in. Which one fits? You may also turn it like a wheel.",
    choice: trio(right),
    rule: `To go in, a plug has to face the wall, so its pins are the mirror image of the holes. Turned like a wheel, only the ${SIDE[right]} one is.`,
    width: ROW,
    height: 344,
    body:
      at(
        300,
        82,
        rect(-76, -76, 152, 152, { r: 12, w: 2, s: GREY }) + face(cells, false),
      ) +
      tiles(
        176,
        (i) => at(90, 88, face(options[order[i]!]!, true), quarter[i]),
        166,
      ),
    alt: "A round wall socket with four holes, and below it three round plugs with four pins each.",
  };
});
