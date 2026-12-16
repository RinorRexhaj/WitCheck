/** Little scenes: things that move, balance, shine, see and connect. */
import {
  at,
  circle,
  counts,
  crossings,
  dist,
  fixedOptions,
  GREY,
  head,
  INK,
  key,
  label,
  line,
  onBoard,
  polygon,
  polyline,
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
  step,
  tiles,
  toSegment,
  trio,
  visual,
  type Cell,
  type P,
} from "./kit";

const LETTERS = ["P", "Q", "R"] as const;
/** A letter on a white disc. */
const tag = (c: P, text: string, r = 15) =>
  circle(c, r, { f: "#fff", w: 2.5 }) + label(c[0], c[1], text, r * 1.15);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** A ball rolls diagonally from a corner and bounces off the sides. */
export const billiard = visual("billiard", (rng) => {
  const [w, h, S] = [rng.int(4, 9), rng.int(3, 6), 46];
  const length = (w * h) / gcd(w, h);
  const [across, up] = [length / w, length / h];
  const bounces = across + up - 2;
  if (bounces < 4 || bounces > 8) return null;
  // Rolled square by square, to check the parity rule.
  let [x, y, dx, dy] = [0, 0, 1, 1];
  for (let t = 0; t < length; t += 1) {
    x += dx;
    y += dy;
    if (x === 0 || x === w) dx = -dx;
    if (y === 0 || y === h) dy = -dy;
  }
  if ((x === w) !== (across % 2 === 1) || (y === h) !== (up % 2 === 1))
    return null;
  const right = y === h ? (x === w ? 1 : 0) : 2;
  return {
    prompt:
      "The ball rolls off along the arrow, always exactly diagonally across the squares. It bounces off every side. Which corner does it roll into first?",
    choice: fixedOptions(
      [
        "The top left corner",
        "The top right corner",
        "The bottom right corner",
      ],
      right,
    ),
    rule: `The ball bounces ${bounces} times and then reaches the ${["top left", "top right", "bottom right"][right]} corner.`,
    width: w * S + 40,
    height: h * S + 40,
    body:
      squares(20, 20, w, h, S, "#cfcfcf") +
      rect(20, 20, w * S, h * S, { w: 6 }) +
      circle([20, 20 + h * S], 13, { f: INK }) +
      line([34, 6 + h * S], [52, h * S - 12], { w: 4 }) +
      head([34, 6 + h * S], [62, h * S - 22], 17),
    alt: "A squared table with a black ball in the bottom corner on one side and an arrow pointing diagonally up.",
  };
});

/** A path with turns, walked back the other way. */
export const wayBack = visual("way-back", (rng) => {
  const turns = range(3).map(() => (rng.next() < 0.5 ? 1 : -1));
  const name = (t: number[]) =>
    t
      .map((v, i) => {
        const word = v === 1 ? "right" : "left";
        return i ? word : word[0]!.toUpperCase() + word.slice(1);
      })
      .join(", ");
  const swap = (t: number[]) => t.map((v) => -v);
  const back = [...turns].reverse();
  const options = [swap(back), turns, swap(turns), back];
  const real = name(options[0]!);
  const wrong = [...new Set(options.slice(1).map(name))].filter(
    (o) => o !== real,
  );
  if (wrong.length < 2) return null;
  let d = rng.int(0, 3);
  let here: Cell = [0, 0];
  const corners: Cell[] = [here];
  const visited = new Set([key(here)]);
  for (let leg = 0; leg < 4; leg += 1) {
    for (let s = rng.int(2, 4); s > 0; s -= 1) {
      here = step(here, d);
      if (visited.has(key(here))) return null;
      visited.add(key(here));
    }
    corners.push(here);
    d += turns[leg] ?? 0;
  }
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
  if (w > 8 || h > 6) return null;
  const S = 46;
  const points = corners.map((c): P => [
    40 + (c[0] - x0) * S,
    40 + (c[1] - y0) * S,
  ]);
  return {
    prompt:
      "You walked this road from the house to the star. Now you walk back to the house. Which turns do you make on the way back, in order?",
    choice: shuffleOptions(rng, real, [wrong[0]!, wrong[1]!]),
    rule: `On the way back the turns come in the opposite order, and every left becomes a right: ${real.toLowerCase()}.`,
    width: w * S + 80,
    height: h * S + 80,
    body:
      polyline(points, { w: 22, s: "#c9c9c9" }) +
      sign("house", points[0]!, 17) +
      sign("star", points.at(-1)!, 17),
    alt: "A road with three square corners between a house and a star.",
  };
});

/** Where is the tree, seen by the walker? */
export const walkerMap = visual("walker-map", (rng) => {
  const facing = rng.pick([90, 135, 180, 225, 270]) + rng.int(-12, 12);
  const right = rng.int(0, 3);
  const angle = [-45, 45, -135, 135][right]! + rng.int(-13, 13);
  const c: P = [200, 165];
  const ahead = spin([0, -1], facing);
  const to = spin([0, -rng.int(105, 130)], facing + angle);
  const tree: P = [c[0] + to[0], c[1] + to[1]];
  const names = [
    "In front, on their left",
    "In front, on their right",
    "Behind, on their left",
    "Behind, on their right",
  ];
  const others = rng.shuffle(range(4).filter((i) => i !== right));
  return {
    prompt:
      "A map seen from above. The walker looks the way the arrow points. Where is the star for the walker?",
    choice: shuffleOptions(rng, names[right]!, [
      names[others[0]!]!,
      names[others[1]!]!,
    ]),
    rule: `Turn the map until the arrow points up: the star is then ${names[right]!.toLowerCase().replace("their ", "the ")}.`,
    width: 400,
    height: 330,
    body:
      rect(4, 4, 392, 322, { s: GREY, w: 2, r: 12 }) +
      circle(c, 22, { f: "#d9d9d9" }) +
      line(
        [c[0] + ahead[0] * 22, c[1] + ahead[1] * 22],
        [c[0] + ahead[0] * 46, c[1] + ahead[1] * 46],
        { w: 5 },
      ) +
      head(c, [c[0] + ahead[0] * 60, c[1] + ahead[1] * 60], 19) +
      sign("star", tree, 17),
    alt: "A map with a round walker, an arrow showing where they look, and a star some way off.",
  };
});

/** Islands and bridges; how many must be closed? */
export const bridges = visual("bridges", (rng) => {
  const columns = [1, rng.int(2, 3), rng.int(1, 3), rng.int(2, 3), 1];
  const islands: P[] = [];
  const layer: number[][] = [];
  columns.forEach((count, c) => {
    layer.push(
      range(count).map((i) => {
        islands.push([
          45 + c * 100,
          150 + (i - (count - 1) / 2) * 105 + rng.int(-8, 8),
        ]);
        return islands.length - 1;
      }),
    );
  });
  const links: [number, number][] = [];
  for (let c = 0; c < 4; c += 1)
    for (const a of layer[c]!)
      for (const b of layer[c + 1]!) if (rng.next() < 0.75) links.push([a, b]);
  for (const ids of layer.slice(1, 4))
    for (let i = 1; i < ids.length; i += 1)
      if (rng.next() < 0.35) links.push([ids[i - 1]!, ids[i]!]);
  const seg = ([a, b]: [number, number]): P[] => [islands[a]!, islands[b]!];
  const shares = (a: [number, number], b: [number, number]) =>
    a.some((v) => b.includes(v));
  for (const [i, a] of links.entries())
    for (const b of links.slice(i + 1))
      if (!shares(a, b) && crossings(seg(a), seg(b)).length) return null;
  if (
    links.some((l) =>
      islands.some(
        (p, i) => !l.includes(i) && toSegment(p, seg(l)[0]!, seg(l)[1]!) < 32,
      ),
    )
  )
    return null;
  const goal = islands.length - 1;
  const joined = (closed: Set<number>) => {
    const seen = new Set([0]);
    const stack = [0];
    while (stack.length) {
      const v = stack.pop()!;
      links.forEach(([a, b], i) => {
        if (closed.has(i) || (a !== v && b !== v)) return;
        const next = a === v ? b : a;
        if (!seen.has(next)) {
          seen.add(next);
          stack.push(next);
        }
      });
    }
    return seen.size === islands.length ? "all" : seen.has(goal);
  };
  if (joined(new Set()) !== "all") return null;
  // The fewest bridges that separate the two, by trying every set.
  const cuts = (size: number, from = 0, chosen: number[] = []): boolean =>
    chosen.length === size
      ? joined(new Set(chosen)) === false
      : range(links.length - from).some((i) =>
          cuts(size, from + i + 1, [...chosen, from + i]),
        );
  const fewest = [1, 2, 3].find((n) => cuts(n));
  if (!fewest || links.length < 8) return null;
  // Not simply the bridges at the castle or the harbour.
  const at0 = links.filter((l) => l.includes(0)).length;
  const at1 = links.filter((l) => l.includes(goal)).length;
  if (Math.min(at0, at1) <= fewest) return null;
  return {
    prompt:
      "Nobody should be able to get from the house to the star. What is the smallest number of bridges you have to close?",
    choice: fixedOptions(["1 bridge", "2 bridges", "3 bridges"], fewest - 1),
    rule: `Closing ${fewest} well-chosen bridge${fewest > 1 ? "s" : ""} is enough, and fewer always leave a way through.`,
    width: 490,
    height: 300,
    body:
      links
        .map((l) => {
          const [a, b] = seg(l);
          return line(a!, b!, { w: 13 }) + line(a!, b!, { w: 7, s: "#fff" });
        })
        .join("") +
      islands.map((p) => circle(p, 24, { f: "#d4d4d4" })).join("") +
      sign("house", islands[0]!, 13) +
      sign("star", islands[goal]!, 13),
    alt: "Round islands joined by bridges, with a house on the first island and a star on the last.",
  };
});

/** A chain in which some rings only lie on each other. */
export const chain = visual("chain", (rng) => {
  const COUNT = 6;
  const R = 46;
  const GAP = 66;
  const held = rng.int(2, 5);
  const linked = range(COUNT - 1).map((i) =>
    i < held - 1 ? true : i === held - 1 ? false : rng.next() < 0.6,
  );
  const overs = linked.map(() => rng.next() < 0.5);
  const c = (i: number): P => [62 + i * GAP, 68];
  const arc = (i: number, from: number, to: number) =>
    range(25).map((k): P => {
      const a = ((from + ((to - from) * k) / 24) * Math.PI) / 180;
      return [c(i)[0] + R * Math.cos(a), c(i)[1] + R * Math.sin(a)];
    });
  // The angle at which two neighbouring rings cross.
  const cross = (Math.acos(GAP / 2 / R) * 180) / Math.PI;
  const piece = (i: number, mid: number) =>
    polyline(arc(i, mid - 17, mid + 17), { w: 15 }) +
    polyline(arc(i, mid - 27, mid + 27), { w: 8, s: "#fff" });
  let body = "";
  for (let i = 0; i < COUNT; i += 1)
    body +=
      circle(c(i), R, { w: 15 }) +
      circle(c(i), R, { w: 8, s: i === 0 ? "#b5b5b5" : "#fff" });
  for (let i = 0; i < COUNT - 1; i += 1) {
    // Ring i + 1 is drawn over ring i at both crossings. Linked rings take
    // turns: one is on top above, the other below.
    if (linked[i]) body += piece(i, overs[i] ? -cross : cross);
  }
  // The first ring keeps its grey where it was drawn again.
  if (linked[0])
    body += polyline(
      arc(
        0,
        (overs[0] ? -cross : cross) - 27,
        (overs[0] ? -cross : cross) + 27,
      ),
      { w: 8, s: "#b5b5b5" },
    );
  return {
    prompt:
      "Some of these stiff rings are linked through each other. Others only lie on top. You lift the grey ring. How many rings come up, counting the grey one?",
    choice: counts(rng, held, "ring", "rings"),
    rule: `Two rings are linked when each goes over the other once. From the grey ring that holds for ${held} rings in a row; the next one only lies there.`,
    width: 454,
    height: 136,
    body,
    alt: "Six rings in a row, each overlapping the next. The ring at one end is grey.",
  };
});

/** Three lamps on one battery; switches stand open or closed. */
export const lamps = visual("lamps", (rng) => {
  // Open switches: on the top or bottom wire before lamp i, or beside a lamp.
  const rails = range(3).map(() => [false, false]);
  const leads = range(3).map(() => [false, false]);
  for (const row of [rails, leads])
    for (const pair of row)
      for (const k of [0, 1])
        pair[k] = rng.next() < (row === rails ? 0.16 : 0.3);
  const lit = range(3).filter(
    (i) =>
      !leads[i]!.some(Boolean) &&
      rails.slice(0, i + 1).every((r) => !r.some(Boolean)),
  );
  const open = [...rails, ...leads].flat().filter(Boolean).length;
  if (lit.length !== 1 || open > 4) return null;
  const right = lit[0]!;
  const x = (i: number) => 165 + i * 130;
  const [T, B] = [36, 254];
  /** A switch on a wire from a to b, open or closed. */
  const part = (a: P, b: P, isOpen: boolean) => {
    const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const len = dist(a, b);
    const u: P = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const p = (t: number): P => [m[0] + u[0] * t, m[1] + u[1] * t];
    const swing = spin([u[0] * 32, u[1] * 32], isOpen ? -38 : 0);
    return (
      line(a, p(-16), { w: 4 }) +
      line(p(16), b, { w: 4 }) +
      line(p(-16), [p(-16)[0] + swing[0], p(-16)[1] + swing[1]], { w: 4 }) +
      circle(p(-16), 5, { f: INK, w: 1 }) +
      circle(p(16), 5, { f: INK, w: 1 })
    );
  };
  const lamp = (i: number) =>
    part([x(i), T], [x(i), 120], leads[i]![0]!) +
    part([x(i), 170], [x(i), B], leads[i]![1]!) +
    circle([x(i), 145], 25, { f: "#fff", w: 4 }) +
    line([x(i) - 17, 128], [x(i) + 17, 162], { w: 3 }) +
    line([x(i) + 17, 128], [x(i) - 17, 162], { w: 3 });
  const starts = [40, x(0), x(1)];
  return {
    prompt:
      "Only one of these lamps lights up, because some switches are open. Which lamp is it?",
    choice: fixedOptions(
      ["The left lamp", "The middle lamp", "The right lamp"],
      right,
    ),
    rule: `From the ${SIDE[right]} lamp, closed wires lead to both ends of the battery. Each of the others has an open switch in its way.`,
    width: 470,
    height: 290,
    body:
      range(3)
        .map(
          (i) =>
            part([starts[i]!, T], [x(i), T], rails[i]![0]!) +
            part([starts[i]!, B], [x(i), B], rails[i]![1]!),
        )
        .join("") +
      line([40, T], [40, 128], { w: 4 }) +
      line([40, 160], [40, B], { w: 4 }) +
      line([16, 128], [64, 128], { w: 5 }) +
      line([28, 144], [52, 144], { w: 10 }) +
      line([40, 148], [40, 160], { w: 4 }) +
      range(3).map(lamp).join(""),
    alt: "A battery feeds three round lamps side by side through wires with open and closed switches.",
  };
});

/** Follow the arrows from square to square. */
export const arrowBoard = visual("arrow-board", (rng) => {
  const [COLS, ROWS, S] = [6, 5, 56];
  const cells = range(COLS * ROWS).map((i): Cell => [
    i % COLS,
    Math.floor(i / COLS),
  ]);
  const way = new Map(cells.map((c) => [key(c), rng.int(0, 3)]));
  const follow = (from: Cell) => {
    const seen = new Set<string>();
    let here = from;
    while (onBoard(here, COLS, ROWS)) {
      if (seen.has(key(here))) return null;
      seen.add(key(here));
      here = step(here, way.get(key(here))!);
    }
    return { exit: here, steps: seen.size };
  };
  const start = rng.pick(cells);
  const real = follow(start);
  if (!real || real.steps < 9) return null;
  const others = new Map<string, Cell>();
  for (const c of cells) {
    const f = follow(c);
    if (f && key(f.exit) !== key(real.exit)) others.set(key(f.exit), f.exit);
  }
  if (others.size < 2) return null;
  const exits = [real.exit, ...rng.shuffle([...others.values()]).slice(0, 2)];
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  const mid = (c: Cell): P => [76 + c[0] * S, 76 + c[1] * S];
  return {
    prompt:
      "Start on the grey square. Each arrow sends you one square on, the way it points. Which sign do you come to when you leave the board?",
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `After ${real.steps} arrows you leave the board at the ${signs[0]}.`,
    width: COLS * S + 96,
    height: ROWS * S + 96,
    body:
      rect(48 + start[0] * S, 48 + start[1] * S, S, S, {
        f: "#c4c4c4",
        w: 1,
      }) +
      squares(48, 48, COLS, ROWS, S, "#9a9a9a") +
      cells
        .map((c) => {
          const [x, y] = mid(c);
          const u = spin([0, -1], way.get(key(c))! * 90);
          const tail: P = [x - u[0] * 17, y - u[1] * 17];
          return (
            line(tail, [x + u[0] * 8, y + u[1] * 8], { w: 5 }) +
            head(tail, [x + u[0] * 19, y + u[1] * 19], 17)
          );
        })
        .join("") +
      scatter(exits.map((c, i) => [mid(c), sign(signs[i]!, mid(c), 15)])),
    alt: "A board of squares, each with an arrow. One square is grey, and three signs stand around the edge.",
  };
});

/** Balance scales that show what weighs as much as what. */
export const scales = visual("scales", (rng) => {
  type Kind = "ball" | "box" | "cone";
  const box = rng.int(2, 4);
  const extra = rng.int(1, 2);
  const coneHeavier = rng.next() < 0.5;
  const cone = coneHeavier ? box + extra : box - extra;
  if (cone < 1) return null;
  const draw = (kind: Kind, [x, y]: P) =>
    ({
      ball: circle([x, y - 11], 11, { f: INK, w: 1 }),
      box: rect(x - 15, y - 30, 30, 30, { f: "#c9c9c9" }),
      cone: polygon(
        [
          [x, y - 38],
          [x + 18, y],
          [x - 18, y],
        ],
        { f: "#fff" },
      ),
    })[kind];
  const pan = (items: Kind[], x: number) => {
    const wide = (k: Kind) => (k === "ball" ? 25 : 39);
    const total = items.reduce((s, k) => s + wide(k), 0);
    let left = x - total / 2;
    return (
      items
        .map((k) => {
          left += wide(k);
          return draw(k, [left - wide(k) / 2, 92]);
        })
        .join("") +
      polyline(
        [
          [x - 62, 88],
          [x - 52, 96],
          [x + 52, 96],
          [x + 62, 88],
        ],
        { w: 5 },
      )
    );
  };
  const scale = (a: Kind[], b: Kind[]) =>
    pan(a, 82) +
    pan(b, 228) +
    line([82, 98], [82, 112], { w: 4 }) +
    line([228, 98], [228, 112], { w: 4 }) +
    line([82, 112], [228, 112], { w: 6 }) +
    polygon(
      [
        [155, 113],
        [175, 148],
        [135, 148],
      ],
      { f: "#fff", w: 4 },
    );
  const balls = (n: number): Kind[] => range(n).map(() => "ball");
  // Which ones balance decides the question; heaviest or lightest is asked.
  const weights = { ball: 1, box, cone };
  const second: [Kind[], Kind[]] = coneHeavier
    ? [["cone"], ["box", ...balls(extra)]]
    : [["cone", ...balls(extra)], ["box"]];
  const weigh = (items: Kind[]) => items.reduce((s, k) => s + weights[k], 0);
  if (weigh(second[0]) !== weigh(second[1])) return null;
  const names = ["One ball", "One box", "One cone"] as const;
  const sums = [1, box, cone];
  if (new Set(sums).size < 3) return null;
  const right = sums.indexOf(Math.max(...sums));
  return {
    prompt: "Both scales are exactly level. Which one thing is the heaviest?",
    choice: fixedOptions([...names], right),
    rule: `A box weighs as much as ${box} balls and a cone as much as ${cone}, so ${names[right]!.toLowerCase()} is the heaviest.`,
    width: 640,
    height: 160,
    body: scale(["box"], balls(box)) + at(328, 0, scale(...second)),
    alt: "Two level scales with black balls, grey boxes and white cones on their pans.",
  };
});

/** Wheels joined by straight and crossed belts. */
export const belts = visual("belts", (rng) => {
  const COUNT = 6;
  const R = 30;
  const wheels = range(COUNT).map((i): P => [
    52 + i * 84,
    (i % 2 ? 175 : 65) + rng.int(-12, 12),
  ]);
  const crossed = range(COUNT - 1).map(() => rng.next() < 0.45);
  const turn = [1];
  for (const c of crossed) turn.push(c ? -turn.at(-1)! : turn.at(-1)!);
  const named = rng
    .shuffle(range(COUNT - 1).map((i) => i + 1))
    .slice(0, 3)
    .sort((a, b) => a - b);
  const other = named.filter((i) => turn[i] === -1);
  if (other.length !== 1 || crossed.filter(Boolean).length < 2) return null;
  const right = named.indexOf(other[0]!);
  const belt = (i: number) => {
    const [a, b] = [wheels[i]!, wheels[i + 1]!];
    const angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    const open = crossed[i]
      ? (Math.acos((2 * R) / dist(a, b)) * 180) / Math.PI
      : 90;
    return [1, -1]
      .map((s) => {
        const p = spin([R, 0], angle + s * open);
        const q = crossed[i] ? ([-p[0], -p[1]] as P) : p;
        return line([a[0] + p[0], a[1] + p[1]], [b[0] + q[0], b[1] + q[1]], {
          w: 3.5,
        });
      })
      .join("");
  };
  const [x, y] = wheels[0]!;
  const bow = range(13).map((k): P => {
    const a = ((-150 + k * 10) * Math.PI) / 180;
    return [x + 17 * Math.cos(a), y + 17 * Math.sin(a)];
  });
  return {
    prompt:
      "The grey wheel turns the way its arrow shows, and the belts turn all the others. Some belts are crossed. Which marked wheel turns the opposite way to the grey one?",
    choice: fixedOptions(["Wheel P", "Wheel Q", "Wheel R"], right),
    rule: `A crossed belt reverses the turning, a straight one keeps it. Only wheel ${LETTERS[right]} comes after an odd number of crossed belts.`,
    width: 524,
    height: 240,
    body:
      range(COUNT - 1)
        .map(belt)
        .join("") +
      wheels
        .map((c, i) => circle(c, R, { f: i ? "#fff" : "#bdbdbd", w: 4 }))
        .join("") +
      polyline(bow, { w: 4 }) +
      head(bow.at(-3)!, bow.at(-1)!, 13) +
      named
        .map((i, k) => label(wheels[i]![0], wheels[i]![1], LETTERS[k]!, 26))
        .join(""),
    alt: "Six wheels in a zigzag row joined by belts, some crossed. The first is grey with an arrow; three others are marked P, Q and R.",
  };
});

/** Blocks on a plank; where does it balance? */
export const balancePoint = visual("balance-point", (rng) => {
  const COLS = 8;
  const S = 44;
  const stacks = range(COLS).map(() => rng.pick([0, 0, 1, 1, 2, 3, 4]));
  const total = stacks.reduce((s, v) => s + v, 0);
  const centre = stacks.reduce((s, v, i) => s + v * (i + 0.5), 0) / total;
  if (total < 7 || total > 12 || !Number.isInteger(centre * 2)) return null;
  // Lopsided, so the balance point isn't the middle of the plank.
  if (Math.abs(centre - COLS / 2) < 0.75) return null;
  const right = rng.int(0, 2);
  const marks = range(3).map((i) => centre + (i - right) * 1.5);
  if (marks.some((m) => m < 0.5 || m > COLS - 0.5)) return null;
  const x = (v: number) => 20 + v * S;
  return {
    prompt:
      "The blocks all weigh the same and are glued to a plank that weighs nothing. You hold it up on one fingertip. Under which point does it balance?",
    choice: fixedOptions(["Point P", "Point Q", "Point R"], right),
    rule: `The weight to the left and right of point ${LETTERS[right]} balances out: that is the average place of the ${total} blocks.`,
    width: COLS * S + 40,
    height: 262,
    body:
      stacks
        .flatMap((h, i) =>
          range(h).map((k) =>
            rect(x(i), 186 - (k + 1) * S, S, S, { f: "#d0d0d0", w: 2.5 }),
          ),
        )
        .join("") +
      rect(x(0), 187, COLS * S, 9, { f: INK, w: 1 }) +
      marks
        .map(
          (m, i) =>
            polygon(
              [
                [x(m), 200],
                [x(m) + 12, 222],
                [x(m) - 12, 222],
              ],
              { f: "#fff" },
            ) + label(x(m), 243, LETTERS[i]!, 22),
        )
        .join(""),
    alt: "Stacks of equal grey blocks on a plank, with three points marked P, Q and R below it.",
  };
});

/** A stick and three dots; which dot is nearest to it? */
export const nearest = visual("nearest", (rng) => {
  const turn = rng.int(-35, 35);
  const c: P = [200, 150];
  const half = spin([95, 0], turn);
  const [a, b]: P[] = [
    [c[0] - half[0], c[1] - half[1]],
    [c[0] + half[0], c[1] + half[1]],
  ];
  const place = (along: number, off: number): P => {
    const p = spin([along, off], turn);
    return [c[0] + p[0], c[1] + p[1]];
  };
  const side = () => (rng.next() < 0.5 ? 1 : -1);
  const s = side();
  const dots = [
    place(rng.int(-55, 55), side() * rng.int(48, 56)),
    // Nearly in line with the stick, but well past its end.
    place(s * rng.int(168, 180), side() * rng.int(4, 14)),
    place(-s * rng.int(60, 130), side() * rng.int(82, 100)),
  ];
  if (dots.some((p) => p[0] < 24 || p[0] > 376 || p[1] < 24 || p[1] > 276))
    return null;
  const gaps = dots.map((p) => toSegment(p, a!, b!));
  if (gaps[1]! < gaps[0]! * 1.28 || gaps[2]! < gaps[0]! * 1.28) return null;
  const order = rng.shuffle([0, 1, 2]);
  const right = order.indexOf(0);
  return {
    prompt: "Which dot is closest to the stick?",
    choice: fixedOptions(["Dot P", "Dot Q", "Dot R"], right),
    rule: `Measured straight to the nearest point of the stick, dot ${LETTERS[right]} is the closest. Being in line with the stick doesn't count.`,
    width: 400,
    height: 300,
    body:
      line(a!, b!, { w: 10 }) +
      order
        .map((o, i) => {
          const [x, y] = dots[o]!;
          return (
            circle([x, y], 8, { f: INK, w: 1 }) +
            label(x, y + (y > 150 ? 21 : -21), LETTERS[i]!, 20)
          );
        })
        .join(""),
    alt: "A thick slanted stick and three dots marked P, Q and R around it.",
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

/** A die rolled over a few squares. */
export const rollingDie = visual("rolling-die", (rng) => {
  const [top, front, side] = rng
    .shuffle([1, 2, 3])
    .map((v) => (rng.next() < 0.5 ? 7 - v : v));
  const rolls = range(3).map(() => rng.pick(["x", "y"] as const));
  if (new Set(rolls).size < 2) return null;
  let die = { top: top!, front: front!, side: side! };
  for (const r of rolls)
    die =
      r === "x"
        ? { top: 7 - die.side, side: die.top, front: die.front }
        : { top: 7 - die.front, front: die.top, side: die.side };
  const wrong = rng
    .shuffle([1, 2, 3, 4, 5, 6].filter((v) => v !== die.top))
    .slice(0, 2);
  const S = 62;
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
  const floor: Cell[] = [[0, 0]];
  for (const r of rolls) {
    const [x, y] = floor.at(-1)!;
    floor.push(r === "x" ? [x + 1, y] : [x, y + 1]);
  }
  const tile = ([x, y]: Cell, last: boolean) =>
    polygon(
      [
        iso(x, y, 0, S),
        iso(x + 1, y, 0, S),
        iso(x + 1, y + 1, 0, S),
        iso(x, y + 1, 0, S),
      ],
      { f: last ? "#b5b5b5" : "#f4f4f4", w: 2.5 },
    );
  const all = floor.flatMap(([x, y]) => [
    iso(x, y, 1, S),
    iso(x + 1, y, 0, S),
    iso(x, y + 1, 0, S),
    iso(x + 1, y + 1, 0, S),
  ]);
  const [x0, x1] = [
    Math.min(...all.map((p) => p[0])),
    Math.max(...all.map((p) => p[0])),
  ];
  const [y0, y1] = [
    Math.min(...all.map((p) => p[1])),
    Math.max(...all.map((p) => p[1])),
  ];
  const ends = floor.map(([x, y]) => iso(x + 0.5, y + 0.5, 0, S));
  return {
    prompt:
      "Opposite sides of a die add up to 7. This die is tipped over from square to square, along the arrows, until it stands on the dark square. How many spots are then on top?",
    choice: shuffleOptions(
      rng,
      `${die.top} spot${die.top > 1 ? "s" : ""}`,
      wrong.map((v) => `${v} spot${v > 1 ? "s" : ""}`) as [string, string],
    ),
    rule: `Tipped ${rolls.length} times, the die ends with the ${die.top} on top.`,
    width: x1 - x0 + 24,
    height: y1 - y0 + 24,
    body: at(
      12 - x0,
      12 - y0,
      floor.map((c, i) => tile(c, i === floor.length - 1)).join("") +
        ends
          .slice(1)
          .map((to, i) => {
            // From the edge the die tips over to the middle of the square.
            const from = ends[i]!;
            const edge: P = [
              from[0] + (to[0] - from[0]) * 0.62,
              from[1] + (to[1] - from[1]) * 0.62,
            ];
            const tip: P = [
              from[0] + (to[0] - from[0]) * 1.2,
              from[1] + (to[1] - from[1]) * 1.2,
            ];
            const neck: P = [
              from[0] + (to[0] - from[0]) * 1.05,
              from[1] + (to[1] - from[1]) * 1.05,
            ];
            return line(edge, neck, { w: 4 }) + head(edge, tip, 14);
          })
          .join("") +
        face((u, v) => iso(u, v, 1, S), top!, "#fff") +
        face((u, v) => iso(1 - u, 1, 1 - v, S), front!, "#ededed") +
        face((u, v) => iso(1, 1 - u, 1 - v, S), side!, "#dadada"),
    ),
    alt: "A die on the first of four floor squares, with arrows leading to a dark square.",
  };
});

/** Posts round a lamp, from above; one shadow is wrong. */
export const shadows = visual("shadows", (rng) => {
  const c: P = [230 + rng.int(-25, 25), 165 + rng.int(-15, 15)];
  const COUNT = 6;
  const first = rng.int(0, 59);
  const posts = range(COUNT).map((i) => {
    const a = first + i * 60 + rng.int(-12, 12);
    const p = spin([rng.int(72, 96), 0], a);
    return { a, p: [c[0] + p[0], c[1] + p[1]] as P };
  });
  const named = rng.shuffle(range(COUNT)).slice(0, 3);
  const right = rng.int(0, 2);
  const off = rng.pick([-42, -36, 36, 42]);
  const shade = posts.map((post, i) => {
    const q = spin([54, 0], post.a + (i === named[right] ? off : 0));
    return [post.p[0] + q[0], post.p[1] + q[1]] as P;
  });
  if (shade.some((p) => p[0] < 12 || p[0] > 448 || p[1] < 12 || p[1] > 318))
    return null;
  const spots = named.map((i): P => {
    const q = spin([0, 25], posts[i]!.a);
    return [posts[i]!.p[0] + q[0], posts[i]!.p[1] + q[1]];
  });
  if (
    spots.some((s) => posts.some((p, i) => toSegment(s, p.p, shade[i]!) < 17))
  )
    return null;
  return {
    prompt:
      "You look straight down on a lamp with posts around it. Each post throws a shadow. Which marked post has a shadow that can't be right?",
    choice: fixedOptions(["Post P", "Post Q", "Post R"], right),
    rule: `A shadow points straight away from the lamp. The one at post ${LETTERS[right]} points off to the side.`,
    width: 460,
    height: 330,
    body:
      posts
        .map((p, i) => line(p.p, shade[i]!, { w: 13, s: "#b0b0b0" }))
        .join("") +
      posts.map((p) => circle(p.p, 9, { f: INK, w: 1 })).join("") +
      circle(c, 17, { f: "#fff", w: 4 }) +
      range(8)
        .map((k) => {
          const u = spin([1, 0], k * 45);
          return line(
            [c[0] + u[0] * 23, c[1] + u[1] * 23],
            [c[0] + u[0] * 32, c[1] + u[1] * 32],
            { w: 3 },
          );
        })
        .join("") +
      spots.map((s, i) => label(s[0], s[1], LETTERS[i]!, 21)).join(""),
    alt: "A shining lamp seen from above with six black posts around it, each with a grey shadow. Three posts are marked P, Q and R.",
  };
});

/** The part of a polygon below a slanted line. */
function below(shape: P[], level: (p: P) => number): P[] {
  return shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length]!;
    const [u, v] = [level(a), level(b)];
    const cut: P[] =
      u >= 0 === v >= 0
        ? []
        : [
            [
              a[0] + ((b[0] - a[0]) * u) / (u - v),
              a[1] + ((b[1] - a[1]) * u) / (u - v),
            ],
          ];
    return u >= 0 ? [a, ...cut] : cut;
  });
}

/** Tilted bottles, standing still; whose water is drawn right? */
export const waterLevel = visual("water-level", (rng) => {
  const right = rng.int(0, 2);
  const tilts = rng
    .shuffle([-1, 1, rng.pick([-1, 1])])
    .map((s) => s * rng.int(28, 48));
  const kinds = rng.shuffle([0, 0.45]);
  return {
    prompt:
      "These closed bottles are held still at a slant, half full of water. In which picture is the water drawn the way it really looks?",
    choice: trio(right),
    rule: `Still water is always level, however the bottle leans. That is so only in the ${SIDE[right]} picture.`,
    width: ROW,
    height: 220,
    body: tiles(220, (i) => {
      const t = tilts[i]!;
      const glass = (
        [
          [-34, -62],
          [34, -62],
          [34, 62],
          [-34, 62],
        ] as P[]
      ).map((p) => spin(p, t));
      // How far the water leans: level, with the bottle, or too far back.
      const lean =
        i === right ? 0 : kinds[i < right ? i : i - 1]! ? t : -t * 0.5;
      const down = spin([0, 1], lean);
      const water = below(glass, (p) => p[0] * down[0] + p[1] * down[1] - 4);
      const neck = (
        [
          [-12, -62],
          [12, -62],
          [12, -82],
          [-12, -82],
        ] as P[]
      ).map((p) => spin(p, t));
      return at(
        90,
        116,
        polygon(water, { f: "#a9a9a9", w: 1, s: "#a9a9a9" }) +
          polygon(glass, { w: 4 }) +
          polygon(neck, { f: INK, w: 2 }),
      );
    }),
    alt: "Three slanted bottles, each partly filled with grey water.",
  };
});

/** Piles of shifted blocks; which one falls? */
export const topple = visual("topple", (rng) => {
  const [W, H, COUNT] = [72, 28, 4];
  /** How far the worst overhang is from tipping; negative falls. */
  const margin = (xs: number[]) =>
    Math.min(
      ...range(COUNT - 1).map((i) => {
        const over = xs.slice(i + 1);
        const centre = over.reduce((s, v) => s + v, 0) / over.length;
        return W / 2 - Math.abs(centre - xs[i]!);
      }),
    );
  const make = (falls: boolean) => {
    for (let t = 0; t < 900; t += 1) {
      const xs = [0];
      while (xs.length < COUNT) xs.push(xs.at(-1)! + rng.int(-30, 30));
      const m = margin(xs);
      const wide = Math.max(...xs) - Math.min(...xs);
      // All three lean out about as far, and none is a close call.
      if (
        wide > 34 &&
        wide < 66 &&
        (falls ? m < -5 && m > -16 : m > 6 && m < 20)
      )
        return xs;
    }
    return null;
  };
  const right = rng.int(0, 2);
  const piles = range(3).map((i) => make(i === right));
  if (piles.some((p) => !p)) return null;
  return {
    prompt:
      "Equal blocks are piled up without glue. Which pile falls over as soon as you let go?",
    choice: trio(right),
    rule: `In the ${SIDE[right]} pile the blocks above one block have their middle beyond its edge, so they tip. In the other two they never do.`,
    width: ROW,
    height: 176,
    body: tiles(176, (i) => {
      const xs = piles[i]!;
      const mid = (Math.max(...xs) + Math.min(...xs)) / 2;
      return (
        line([8, 152], [172, 152], { w: 5 }) +
        xs
          .map(
            (x, k) =>
              rect(90 + x - mid - W / 2, 150 - (k + 1) * H, W, H, {
                f: k % 2 ? "#fff" : "#d6d6d6",
              }) +
              circle([90 + x - mid, 150 - (k + 0.5) * H], 2.5, {
                f: INK,
                w: 1,
              }),
          )
          .join("")
      );
    }),
    alt: "Three piles of four equal blocks, each block shifted sideways. A small dot marks the centre of every block.",
  };
});

/** An eye, a mirror on the wall, and three signs. */
export const mirrorView = visual("mirror-view", (rng) => {
  const WALL = 30;
  const from = rng.int(120, 240);
  const to = from + rng.int(70, 100);
  const eye: P = [rng.int(60, 400), rng.int(190, 270)];
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  const spots = range(3).map((): P => [rng.int(40, 420), rng.int(110, 280)]);
  // Where the line of sight to the sign's mirror image meets the wall.
  const hit = (p: P) => {
    const t = (eye[1] - WALL) / (eye[1] - WALL + (p[1] - WALL));
    return eye[0] + (p[0] - eye[0]) * t;
  };
  const hits = spots.map(hit);
  if (hits[0]! < from + 16 || hits[0]! > to - 16) return null;
  if (hits.slice(1).some((h) => h > from - 22 && h < to + 22)) return null;
  const all = [eye, ...spots];
  if (all.some((p, i) => all.some((q, j) => j > i && dist(p, q) < 62)))
    return null;
  // The right one isn't simply the one nearest to the mirror.
  const middle: P = [(from + to) / 2, WALL];
  if (spots.slice(1).every((s) => dist(s, middle) > dist(spots[0]!, middle)))
    return null;
  return {
    prompt:
      "You look down on a room. The thick line is a flat mirror on the wall. Which sign can the eye see in the mirror?",
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `Light leaves a mirror at the angle it arrives. Only from the ${signs[0]} does it bounce off the mirror into the eye.`,
    width: 460,
    height: 310,
    body:
      rect(16, WALL - 2, 428, 270, { s: GREY, w: 3 }) +
      line([from, WALL], [to, WALL], { w: 13 }) +
      scatter(spots.map((p, i) => [p, sign(signs[i]!, p, 15)])) +
      `<ellipse cx="${eye[0]}" cy="${eye[1]}" rx="21" ry="13" fill="#fff" stroke-width="3.5"/>` +
      circle(eye, 6, { f: INK }),
    alt: "A room from above with a mirror on one wall, an eye, and three signs.",
  };
});

/** Walls and three people; who can see the star? */
export const lineOfSight = visual("line-of-sight", (rng) => {
  const star: P = [rng.int(190, 290), rng.int(40, 90)];
  const people = [80, 240, 400].map((x): P => [
    x + rng.int(-40, 40),
    rng.int(265, 300),
  ]);
  const walls = range(5).map((): [P, P] => {
    const c: P = [rng.int(70, 410), rng.int(125, 225)];
    const h = spin([rng.int(28, 48), 0], rng.int(0, 179));
    return [
      [c[0] - h[0], c[1] - h[1]],
      [c[0] + h[0], c[1] + h[1]],
    ];
  });
  if (
    walls.some((a, i) =>
      walls.some(
        (b, j) =>
          j > i &&
          (crossings(a, b).length > 0 ||
            Math.min(
              toSegment(a[0], ...b),
              toSegment(a[1], ...b),
              toSegment(b[0], ...a),
              toSegment(b[1], ...a),
            ) < 22),
      ),
    )
  )
    return null;
  const view = people.map((p) => {
    const hits = walls.filter((w) => crossings([p, star], w).length);
    // How clearly the line is free, or how clearly it is blocked.
    const ends = (w: [P, P]) =>
      Math.min(toSegment(w[0], p, star), toSegment(w[1], p, star));
    return hits.length
      ? { free: false, clear: Math.max(...hits.map(ends)) }
      : { free: true, clear: Math.min(...walls.map(ends)) };
  });
  if (view.filter((v) => v.free).length !== 1) return null;
  if (view.some((v) => v.clear < 12)) return null;
  const right = view.findIndex((v) => v.free);
  return {
    prompt:
      "You look down on a yard with walls. Three people look for the star. Who can see it, with no wall in the way?",
    choice: fixedOptions(["Person P", "Person Q", "Person R"], right),
    rule: `The straight line from person ${LETTERS[right]} to the star is free. A wall crosses the other two.`,
    width: 480,
    height: 330,
    body:
      rect(5, 5, 470, 320, { s: GREY, w: 2, r: 8 }) +
      walls.map(([a, b]) => line(a, b, { w: 10 })).join("") +
      sign("star", star, 17) +
      people.map((p, i) => tag(p, LETTERS[i]!, 17)).join(""),
    alt: "A yard from above with five short walls, a star near one side and three people marked P, Q and R on the other.",
  };
});

/** A railway whose points are set one way or the other. */
export const railway = visual("railway", (rng) => {
  const y = (level: number, i: number) => 30 + ((i + 0.5) * 320) / 2 ** level;
  const x = [20, 100, 230, 350, 450];
  const set = range(3).map((level) =>
    range(2 ** level).map(() => rng.int(0, 1)),
  );
  let at3 = 0;
  for (let level = 0; level < 3; level += 1) at3 = at3 * 2 + set[level]![at3]!;
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  const ends = [
    at3,
    ...rng.shuffle(range(8).filter((i) => i !== at3)).slice(0, 2),
  ];
  const track = (a: P, b: P, joined: boolean) => {
    const points = range(25).map((k): P => {
      const t = k / 24;
      const s = t * t * (3 - 2 * t);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * s];
    });
    // A branch the points don't lead to starts after a gap.
    return polyline(joined ? points : points.slice(7), { w: 6 });
  };
  let body = line([x[0]!, y(0, 0)], [x[1]!, y(0, 0)], { w: 6 });
  for (let level = 0; level < 3; level += 1)
    for (const i of range(2 ** level))
      for (const b of [0, 1])
        body += track(
          [x[level + 1]!, y(level, i)],
          [x[level + 2]!, y(level + 1, i * 2 + b)],
          set[level]![i] === b,
        );
  return {
    prompt:
      "A train starts at the black dot and always follows the joined-up track. Which sign does it reach?",
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `At each of the three points only one track is joined on. Following them leads to the ${signs[0]}.`,
    width: 500,
    height: 380,
    body:
      body +
      circle([x[0]!, y(0, 0)], 11, { f: INK }) +
      scatter(
        ends.map((e, i) => {
          const p: P = [x[4]! + 24, y(3, e)];
          return [p, sign(signs[i]!, p, 13)];
        }),
      ),
    alt: "A railway line that splits again and again into eight ends. At each split one branch is joined and the other has a gap. Three ends have a sign.",
  };
});

/** Three shapes lie over each other; which sign is in the right part? */
export const overlapSpot = visual("overlap-spot", (rng) => {
  const ring = { c: [185, 135] as P, r: 92 };
  const box = { x: 170, y: 120, w: 190, h: 150 };
  const tri: P[] = [
    [250, 24],
    [400, 190],
    [120, 235],
  ];
  const where = (p: P) => {
    const gap = [
      ring.r - dist(p, ring.c),
      Math.min(
        p[0] - box.x,
        box.x + box.w - p[0],
        p[1] - box.y,
        box.y + box.h - p[1],
      ),
      (() => {
        const s = tri.map((a, i) => {
          const b = tri[(i + 1) % 3]!;
          return (
            ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) /
            dist(a, b)
          );
        });
        return Math.min(...s);
      })(),
    ];
    return {
      code: gap.map((g) => g > 0),
      clear: gap.every((g) => Math.abs(g) > 17),
    };
  };
  const spots = range(3).map((): P => [rng.int(100, 385), rng.int(45, 262)]);
  const found = spots.map(where);
  if (found.some((f) => !f.clear)) return null;
  const codes = found.map((f) => f.code.join());
  const want = found[0]!.code;
  if (new Set(codes).size < 3 || want.filter(Boolean).length !== 2) return null;
  if (found.slice(1).some((f) => f.code.filter(Boolean).length < 1))
    return null;
  if (spots.some((a, i) => spots.some((b, j) => j > i && dist(a, b) < 36)))
    return null;
  const signs = rng.shuffle(SIGNS).slice(0, 3);
  const names = ["circle", "rectangle", "triangle"];
  const inIt = names.filter((_, i) => want[i]);
  const out = names.find((_, i) => !want[i])!;
  return {
    prompt: `Which sign is inside both the ${inIt[0]} and the ${inIt[1]}, but not inside the ${out}?`,
    choice: shuffleOptions(rng, `The ${signs[0]}`, [
      `The ${signs[1]}`,
      `The ${signs[2]}`,
    ]),
    rule: `The ${signs[0]} lies in the ${inIt[0]} and the ${inIt[1]} and outside the ${out}. The other two don't fit all three conditions.`,
    width: 420,
    height: 290,
    body:
      circle(ring.c, ring.r, { w: 4 }) +
      rect(box.x, box.y, box.w, box.h, { w: 4 }) +
      polygon(tri, { w: 4 }) +
      scatter(spots.map((p, i) => [p, sign(signs[i]!, p, 10)])),
    alt: "A circle, a rectangle and a triangle lie partly over each other, with three small signs in different parts.",
  };
});

/** A black strap woven through white ones. */
export const weave = visual("weave", (rng) => {
  const COUNT = 9;
  const over = range(COUNT).map(() => rng.next() < 0.5);
  const times = over.filter(Boolean).length;
  if (times < 3 || times > 6) return null;
  // Not a plain in-and-out pattern.
  if (range(COUNT - 1).filter((i) => over[i] === over[i + 1]).length < 3)
    return null;
  const x = (i: number) => 62 + i * 46;
  const strap = (i: number) =>
    rect(x(i) - 13, 14, 26, 152, { f: "#fff", w: 3 });
  return {
    prompt:
      "A black strap is woven through upright white straps. How many white straps does it pass in front of?",
    choice: counts(rng, times, "strap", "straps"),
    rule: `The black strap covers ${times} of the ${COUNT} white straps and goes behind the rest.`,
    width: 492,
    height: 180,
    body:
      range(COUNT)
        .filter((i) => over[i])
        .map(strap)
        .join("") +
      rect(12, 74, 468, 32, { f: INK, w: 1 }) +
      range(COUNT)
        .filter((i) => !over[i])
        .map(strap)
        .join(""),
    alt: "One wide black strap runs across nine upright white straps, in front of some and behind others.",
  };
});

/** Rooms of a house; which touches the most others? */
export const rooms = visual("rooms", (rng) => {
  type Room = { x: number; y: number; w: number; h: number };
  let house: Room[] = [{ x: 0, y: 0, w: 12, h: 8 }];
  while (house.length < 8) {
    const big = [...house].sort((a, b) => b.w * b.h - a.w * a.h)[
      rng.int(0, Math.min(2, house.length - 1))
    ]!;
    const upright = big.w > big.h ? rng.next() < 0.8 : rng.next() < 0.2;
    const size = upright ? big.w : big.h;
    if (size < 4) return null;
    const cut = rng.int(2, size - 2);
    house = house.filter((r) => r !== big);
    house.push(
      ...(upright
        ? [
            { ...big, w: cut },
            { ...big, x: big.x + cut, w: big.w - cut },
          ]
        : [
            { ...big, h: cut },
            { ...big, y: big.y + cut, h: big.h - cut },
          ]),
    );
  }
  const shared = (a: Room, b: Room) => {
    const across =
      a.x + a.w === b.x || b.x + b.w === a.x
        ? Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
        : 0;
    const down =
      a.y + a.h === b.y || b.y + b.h === a.y
        ? Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
        : 0;
    return Math.max(across, down, 0);
  };
  const touching = house.map(
    (a) => house.filter((b) => b !== a && shared(a, b) > 0).length,
  );
  const most = Math.max(...touching);
  const best = touching.indexOf(most);
  if (touching.filter((t) => t === most).length > 1) return null;
  const close = rng.shuffle(
    range(8).filter((i) => i !== best && touching[i]! >= most - 2),
  );
  // The answer isn't simply the biggest room.
  const area = (i: number) => house[i]!.w * house[i]!.h;
  if (close.length < 2 || range(8).every((i) => area(i) <= area(best)))
    return null;
  const named = [best, close[0]!, close[1]!].sort(
    (a, b) => house[a]!.x - house[b]!.x || house[a]!.y - house[b]!.y,
  );
  const right = named.indexOf(best);
  const S = 37;
  return {
    prompt:
      "The plan of a house. Which of the marked rooms shares a wall with the most other rooms? Meeting only at a corner doesn't count.",
    choice: fixedOptions(["Room P", "Room Q", "Room R"], right),
    rule: `Room ${LETTERS[right]} shares a wall with ${most} rooms. The other two have ${named
      .filter((i) => i !== best)
      .map((i) => touching[i])
      .join(" and ")}.`,
    width: 12 * S + 16,
    height: 8 * S + 16,
    body:
      house
        .map((r) =>
          rect(8 + r.x * S, 8 + r.y * S, r.w * S, r.h * S, { f: "#fff", w: 5 }),
        )
        .join("") +
      named
        .map((i, k) => {
          const r = house[i]!;
          return label(
            8 + (r.x + r.w / 2) * S,
            8 + (r.y + r.h / 2) * S,
            LETTERS[k]!,
            30,
          );
        })
        .join(""),
    alt: "The floor plan of a house with eight rooms. Three are marked P, Q and R.",
  };
});
