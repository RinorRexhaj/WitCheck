/**
 * Gear puzzles (PUZZLES.md, intuitive physics):
 * - in a chain of meshed gears, neighbours turn opposite ways;
 * - a closed loop with an odd number of gears locks;
 * - a gear bolted in place locks every gear meshed with it, directly or
 *   through others. Gears that do not touch it are unaffected.
 *
 * Each generator decides its answer from how it builds the scene. The tests
 * check that answer against `solveGears`, which works only from the drawn
 * geometry (which gears touch).
 */
import { parseCandidate, type PuzzleCandidate } from "../candidate";
import { shuffleOptions } from "../options";
import { Rng } from "../random";
import { candidateId, type Generator } from "../generator";
import { label, n, rotationArrow, svgDocument } from "../svg";

export type Gear = {
  label: string;
  x: number;
  y: number;
  r: number;
  bolted: boolean;
};

export type GearScene = {
  gears: Gear[];
  driver: string;
  clockwise: boolean;
  asked: string;
};

export type GearOutcome = "clockwise" | "counter-clockwise" | "locked";

export const OUTCOME_LABELS: Record<GearOutcome, string> = {
  clockwise: "Clockwise",
  "counter-clockwise": "Counter-clockwise",
  locked: "It can't turn",
};

const LETTERS = "ABCDEFGHIJ";
/** Tooth depth; meshed gears sit exactly r1 + r2 apart, so their teeth overlap. */
const TOOTH = 5;
/** Any two gears that do not mesh are at least this far apart (edge to edge). */
const MIN_GAP = 16;

/** True when two gears mesh: their centres are r1 + r2 apart (within drawing tolerance). */
export function meshes(a: Gear, b: Gear): boolean {
  return Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - (a.r + b.r)) < 1.5;
}

/** Edge-to-edge distance between two gears (negative when they overlap). */
function gap(a: Gear, b: Gear): number {
  return Math.hypot(a.x - b.x, a.y - b.y) - (a.r + b.r);
}

/**
 * Independent solver: builds the mesh graph from geometry, two-colours the
 * driver's component, and reports what the asked gear does.
 */
export function solveGears(scene: GearScene): GearOutcome {
  const index = new Map(scene.gears.map((gear, i) => [gear.label, i]));
  const start = index.get(scene.driver);
  const target = index.get(scene.asked);
  if (start === undefined || target === undefined)
    throw new Error("unknown gear label");

  const side: (0 | 1 | undefined)[] = scene.gears.map(() => undefined);
  side[start] = 0;
  const queue = [start];
  let locked = false;
  while (queue.length > 0) {
    const current = queue.shift()!;
    const gear = scene.gears[current]!;
    if (gear.bolted) locked = true;
    scene.gears.forEach((other, j) => {
      if (j === current || !meshes(gear, other)) return;
      const expected = side[current] === 0 ? 1 : 0;
      if (side[j] === undefined) {
        side[j] = expected;
        queue.push(j);
      } else if (side[j] !== expected) {
        locked = true; // odd cycle: the train cannot turn at all
      }
    });
  }
  if (side[target] === undefined) {
    throw new Error("asked gear is not connected to the driver");
  }
  if (locked) return "locked";
  const sameWay = side[target] === 0;
  return sameWay === scene.clockwise ? "clockwise" : "counter-clockwise";
}

/** Checks that gears either mesh exactly or are clearly apart, so the drawing is unambiguous. */
export function sceneIsUnambiguous(scene: GearScene): boolean {
  for (let i = 0; i < scene.gears.length; i += 1) {
    for (let j = i + 1; j < scene.gears.length; j += 1) {
      const a = scene.gears[i]!;
      const b = scene.gears[j]!;
      if (!meshes(a, b) && gap(a, b) < MIN_GAP) return false;
    }
  }
  return true;
}

function gearPath(gear: Gear): string {
  const teeth = Math.max(8, Math.round(gear.r / 3.2));
  const points: string[] = [];
  for (let t = 0; t < teeth * 4; t += 1) {
    const angle = (t / (teeth * 4)) * Math.PI * 2;
    // Tooth profile: two points out, two points in.
    const radius = t % 4 < 2 ? gear.r + TOOTH / 2 : gear.r - TOOTH / 2;
    points.push(
      `${n(gear.x + radius * Math.cos(angle))},${n(gear.y + radius * Math.sin(angle))}`,
    );
  }
  return `<polygon points="${points.join(" ")}" stroke-width="2"/>`;
}

function boltMark(gear: Gear): string {
  const s = 7;
  return (
    `<rect x="${n(gear.x - s)}" y="${n(gear.y + 12 - s)}" width="${2 * s}" height="${2 * s}" fill="currentColor" stroke="none"/>` +
    label(gear.x, gear.y + 30, "bolted", 11, 600)
  );
}

/** The direction (radians) pointing away from the gears meshed with `gear`. */
function freeSide(scene: GearScene, gear: Gear): number {
  const neighbours = scene.gears.filter(
    (other) => other !== gear && meshes(gear, other),
  );
  if (neighbours.length === 0) return -Math.PI / 2;
  const dx = neighbours.reduce((sum, o) => sum + (o.x - gear.x), 0);
  const dy = neighbours.reduce((sum, o) => sum + (o.y - gear.y), 0);
  return Math.atan2(-dy, -dx);
}

export function renderGears(scene: GearScene, alt: string): string {
  // Crop to the gears plus room for teeth, the driver's arrow and bolt labels.
  const pad = 26;
  const minX = Math.min(...scene.gears.map((g) => g.x - g.r)) - pad;
  const minY = Math.min(...scene.gears.map((g) => g.y - g.r)) - pad;
  const maxX = Math.max(...scene.gears.map((g) => g.x + g.r)) + pad;
  const maxY = Math.max(...scene.gears.map((g) => g.y + g.r)) + 40;
  const body = scene.gears
    .map((gear) => {
      const parts = [
        gearPath(gear),
        label(gear.x, gear.bolted ? gear.y - 6 : gear.y, gear.label, 18),
      ];
      if (gear.bolted) parts.push(boltMark(gear));
      if (gear.label === scene.driver)
        parts.push(
          rotationArrow(
            gear.x,
            gear.y,
            gear.r + 12,
            scene.clockwise,
            freeSide(scene, gear),
          ),
        );
      return parts.join("");
    })
    .join("");
  return svgDocument(maxX - minX, maxY - minY, alt, body, minX, minY);
}

/** A zig-zag chain: each gear meshes with the next and with nothing else. */
function chain(
  rng: Rng,
  count: number,
  firstLetter: number,
  startX: number,
  startY: number,
): Gear[] {
  const gears: Gear[] = [];
  const up = rng.next() < 0.5;
  let x = startX;
  let y = startY;
  for (let i = 0; i < count; i += 1) {
    const r = rng.int(22, 30);
    if (i > 0) {
      const previous = gears[i - 1]!;
      const d = previous.r + r;
      const angle = (30 * Math.PI) / 180;
      x = previous.x + d * Math.cos(angle);
      y = previous.y + ((i % 2 === 1) === up ? -1 : 1) * d * Math.sin(angle);
    } else {
      x += r;
    }
    gears.push({ label: LETTERS[firstLetter + i]!, x, y, r, bolted: false });
  }
  return gears;
}

function describe(scene: GearScene, extra = ""): string {
  const names = scene.gears.map((g) => g.label).join(", ");
  // The direction is stated in the question; repeating the word here could
  // read as the answer, so the arrow is described without it.
  return `Gears ${names}. An arrow on gear ${scene.driver} shows the turning direction given in the question.${extra}`;
}

function candidate(
  generator: { name: string; version: number },
  seed: number,
  scene: GearScene,
  outcome: GearOutcome,
  prompt: string,
  alt: string,
  answerRule: string,
  rng: Rng,
): PuzzleCandidate {
  const correct = OUTCOME_LABELS[outcome];
  const others = (Object.keys(OUTCOME_LABELS) as GearOutcome[])
    .filter((o) => o !== outcome)
    .map((o) => OUTCOME_LABELS[o]) as [string, string];
  const { options, answerKey } = shuffleOptions(rng, correct, others);
  return parseCandidate({
    id: candidateId("physics", generator.name, seed),
    roundType: "physics",
    prompt,
    options,
    answerKey,
    answerRule,
    assets: { kind: "svg", svg: renderGears(scene, alt), alt },
    generator: {
      name: generator.name,
      version: generator.version,
      seed,
      params: { scene },
    },
    sourceNote:
      "Generated (WitCheck gear generator). Inspired by MechBench-style gear trains.",
    review: "pending",
  });
}

function retry<T>(build: (attempt: number) => T | null): T {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const result = build(attempt);
    if (result) return result;
  }
  throw new Error("could not build an unambiguous scene");
}

/** A single chain of 4–7 gears; ask about a gear at least two steps from the driver. */
export const gearsRow: Generator = {
  name: "gears-row",
  version: 1,
  roundType: "physics",
  generate(seed) {
    const rng = new Rng(seed * 7919 + 1);
    const { scene, steps } = retry(() => {
      const count = rng.int(4, 7);
      const gears = chain(rng, count, 0, 24, 140);
      const askedIndex = rng.int(2, count - 1);
      const scene: GearScene = {
        gears,
        driver: "A",
        clockwise: rng.next() < 0.5,
        asked: gears[askedIndex]!.label,
      };
      return sceneIsUnambiguous(scene) ? { scene, steps: askedIndex } : null;
    });
    // By construction: each step reverses direction.
    const sameWay = steps % 2 === 0;
    const outcome: GearOutcome =
      sameWay === scene.clockwise ? "clockwise" : "counter-clockwise";
    const direction = scene.clockwise ? "clockwise" : "counter-clockwise";
    return candidate(
      this,
      seed,
      scene,
      outcome,
      `Gear A turns ${direction}. Which way does gear ${scene.asked} turn?`,
      describe(scene, ` Each gear meshes with the next one in the chain.`),
      `Meshed gears turn opposite ways. ${scene.asked} is ${steps} steps from A, so it turns ${steps % 2 === 0 ? "the same way as" : "the opposite way to"} A.`,
      rng,
    );
  },
};

/** A closed ring of 3–6 equal gears. Odd rings lock. */
export const gearsLoop: Generator = {
  name: "gears-loop",
  version: 1,
  roundType: "physics",
  generate(seed) {
    const rng = new Rng(seed * 6007 + 3);
    const count = rng.pick([3, 4, 5, 6]);
    const r = 26;
    const ringRadius = r / Math.sin(Math.PI / count); // neighbours exactly 2r apart
    const offset = rng.next() * Math.PI * 2;
    const cx = ringRadius + r + 30;
    const cy = ringRadius + r + 30;
    const gears: Gear[] = Array.from({ length: count }, (_, i) => {
      const angle = offset + (i / count) * Math.PI * 2;
      return {
        label: LETTERS[i]!,
        x: cx + ringRadius * Math.cos(angle),
        y: cy + ringRadius * Math.sin(angle),
        r,
        bolted: false,
      };
    });
    const askedIndex = rng.int(1, count - 1);
    const scene: GearScene = {
      gears,
      driver: "A",
      clockwise: rng.next() < 0.5,
      asked: gears[askedIndex]!.label,
    };
    // By construction: an odd ring locks; an even ring alternates around the loop.
    const outcome: GearOutcome =
      count % 2 === 1
        ? "locked"
        : (askedIndex % 2 === 0) === scene.clockwise
          ? "clockwise"
          : "counter-clockwise";
    const direction = scene.clockwise ? "clockwise" : "counter-clockwise";
    return candidate(
      this,
      seed,
      scene,
      outcome,
      `The ${count} gears form a closed ring. Someone tries to turn gear A ${direction}. What does gear ${scene.asked} do?`,
      describe(
        scene,
        ` The ${count} gears form a closed ring; each meshes with its two neighbours.`,
      ),
      count % 2 === 1
        ? `A ring with an odd number (${count}) of meshed gears cannot turn: going round the ring, each gear would have to turn both ways at once.`
        : `A ring with an even number (${count}) of gears turns freely; neighbours alternate, so ${scene.asked}, ${askedIndex} steps from A, turns ${askedIndex % 2 === 0 ? "the same way as" : "the opposite way to"} A.`,
      rng,
    );
  },
};

/** A chain plus a bolted gear, either meshed into the chain (all locked) or in a separate train (no effect). */
export const gearsJam: Generator = {
  name: "gears-jam",
  version: 1,
  roundType: "physics",
  generate(seed) {
    const rng = new Rng(seed * 4423 + 11);
    const lockedCase = rng.next() < 0.5;
    const built = retry(() => {
      const count = rng.int(4, 6);
      const gears = chain(rng, count, 0, 24, 110);
      let bolted: Gear;
      if (lockedCase) {
        const index = rng.int(1, count - 1);
        gears[index] = { ...gears[index]!, bolted: true };
        bolted = gears[index]!;
      } else {
        // A separate two-gear train below the chain, one gear bolted, clearly apart.
        const train = chain(rng, 2, count, 40 + rng.int(0, 120), 250);
        train[rng.int(0, 1)]!.bolted = true;
        gears.push(...train);
        bolted = train.find((g) => g.bolted)!;
      }
      const candidates = gears
        .slice(0, count)
        .filter((g) => g.label !== "A" && !g.bolted);
      const asked = rng.pick(candidates);
      const scene: GearScene = {
        gears,
        driver: "A",
        clockwise: rng.next() < 0.5,
        asked: asked.label,
      };
      if (!sceneIsUnambiguous(scene)) return null;
      const steps = gears.indexOf(asked);
      return { scene, bolted, steps };
    });
    const { scene, bolted, steps } = built;
    const outcome: GearOutcome = lockedCase
      ? "locked"
      : (steps % 2 === 0) === scene.clockwise
        ? "clockwise"
        : "counter-clockwise";
    const direction = scene.clockwise ? "clockwise" : "counter-clockwise";
    return candidate(
      this,
      seed,
      scene,
      outcome,
      `Gear ${bolted.label} is bolted in place and cannot move. Someone tries to turn gear A ${direction}. What does gear ${scene.asked} do?`,
      describe(scene, ` Gear ${bolted.label} is marked as bolted in place.`),
      lockedCase
        ? `${bolted.label} is meshed into the same chain as A, so nothing in that chain can turn.`
        : `${bolted.label} is in a separate train that does not touch A's chain. ${scene.asked} is ${steps} steps from A, so it turns ${steps % 2 === 0 ? "the same way as" : "the opposite way to"} A.`,
      rng,
    );
  },
};
