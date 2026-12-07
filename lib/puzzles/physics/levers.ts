/**
 * Lever (seesaw) puzzles: a weightless plank on a central pivot with boxes at
 * marked distances. The side with the larger total weight × distance goes
 * down; equal totals stay level. Distractor scenes often put the heavier
 * total mass on the side that rises.
 */
import { parseCandidate } from "../candidate";
import { shuffleOptions } from "../options";
import { Rng } from "../random";
import { candidateId, type Generator } from "../generator";
import { label, n, svgDocument } from "../svg";

export type Box = { side: "left" | "right"; distance: number; mass: number };
export type LeverScene = { boxes: Box[] };
export type LeverOutcome = "left" | "right" | "level";

export const LEVER_LABELS: Record<LeverOutcome, string> = {
  left: "The left side goes down",
  right: "The right side goes down",
  level: "It stays level",
};

const MARKS = 6;
const SPACING = 26;
const PIVOT_X = 200;
const PLANK_Y = 150;

/** Independent solver: compares turning moments. */
export function solveLever(scene: LeverScene): LeverOutcome {
  const moment = (side: Box["side"]) =>
    scene.boxes
      .filter((b) => b.side === side)
      .reduce((sum, b) => sum + b.mass * b.distance, 0);
  const left = moment("left");
  const right = moment("right");
  if (left === right) return "level";
  return left > right ? "left" : "right";
}

function renderLever(scene: LeverScene, alt: string): string {
  const half = MARKS * SPACING + 20;
  const parts: string[] = [
    // Plank, pivot and ground
    `<line x1="${PIVOT_X - half}" y1="${PLANK_Y}" x2="${PIVOT_X + half}" y2="${PLANK_Y}" stroke-width="5"/>`,
    `<polygon points="${PIVOT_X},${PLANK_Y + 3} ${PIVOT_X - 18},${PLANK_Y + 36} ${PIVOT_X + 18},${PLANK_Y + 36}" stroke-width="2.5"/>`,
    `<line x1="${PIVOT_X - 60}" y1="${PLANK_Y + 37}" x2="${PIVOT_X + 60}" y2="${PLANK_Y + 37}" stroke-width="2"/>`,
  ];
  for (let mark = 1; mark <= MARKS; mark += 1) {
    for (const sign of [-1, 1]) {
      const x = PIVOT_X + sign * mark * SPACING;
      parts.push(
        `<line x1="${x}" y1="${PLANK_Y + 4}" x2="${x}" y2="${PLANK_Y + 12}" stroke-width="1.5"/>`,
      );
      parts.push(label(x, PLANK_Y + 22, String(mark), 10, 500));
    }
  }
  for (const box of scene.boxes) {
    const x = PIVOT_X + (box.side === "left" ? -1 : 1) * box.distance * SPACING;
    const size = 12 + box.mass * 1.4; // at most 24.6px, under the 26px mark spacing
    parts.push(
      `<rect x="${n(x - size / 2)}" y="${n(PLANK_Y - 3 - size)}" width="${n(size)}" height="${n(size)}" rx="3" stroke-width="2"/>`,
    );
    parts.push(label(x, PLANK_Y - 12 - size, `${box.mass} kg`, 11, 700));
  }
  // Crop above the tallest box and its label.
  const top = PLANK_Y - 60;
  return svgDocument(400, PLANK_Y + 50 - top, alt, parts.join(""), 0, top);
}

function describeBoxes(scene: LeverScene, side: Box["side"]): string {
  const boxes = scene.boxes.filter((b) => b.side === side);
  return boxes
    .map((b) => `a ${b.mass} kg box at mark ${b.distance}`)
    .join(" and ");
}

export const levers: Generator = {
  name: "levers",
  version: 1,
  roundType: "physics",
  generate(seed) {
    const rng = new Rng(seed * 3571 + 5);
    const target: LeverOutcome = rng.pick([
      "left",
      "right",
      "left",
      "right",
      "level",
    ]);
    const counterintuitive = rng.next() < 0.6;

    let scene: LeverScene | null = null;
    for (let attempt = 0; attempt < 2_000 && !scene; attempt += 1) {
      const boxes: Box[] = [];
      for (const side of ["left", "right"] as const) {
        const count = rng.int(1, 2);
        const distances = rng.shuffle([1, 2, 3, 4, 5, 6]).slice(0, count);
        for (const distance of distances)
          boxes.push({ side, distance, mass: rng.int(1, 9) });
      }
      const candidate: LeverScene = { boxes };
      const moments = { left: 0, right: 0 };
      const masses = { left: 0, right: 0 };
      for (const b of boxes) {
        moments[b.side] += b.mass * b.distance;
        masses[b.side] += b.mass;
      }
      // By construction: compare moments.
      const outcome: LeverOutcome =
        moments.left === moments.right
          ? "level"
          : moments.left > moments.right
            ? "left"
            : "right";
      if (outcome !== target) continue;
      if (counterintuitive && target !== "level") {
        const rising = target === "left" ? "right" : "left";
        if (masses[rising] <= masses[target]) continue; // the heavier pile should rise
      }
      scene = candidate;
    }
    if (!scene) throw new Error("could not build a lever scene");

    const leftDesc = describeBoxes(scene, "left");
    const rightDesc = describeBoxes(scene, "right");
    const alt = `A plank balanced on a pivot in the middle, with marks 1 to ${MARKS} on each side. Left: ${leftDesc}. Right: ${rightDesc}.`;
    const moment = (side: Box["side"]) =>
      scene!.boxes
        .filter((b) => b.side === side)
        .map((b) => `${b.mass}×${b.distance}`)
        .join(" + ");
    const correct = LEVER_LABELS[target];
    const others = (Object.keys(LEVER_LABELS) as LeverOutcome[])
      .filter((o) => o !== target)
      .map((o) => LEVER_LABELS[o]) as [string, string];
    const { options, answerKey } = shuffleOptions(rng, correct, others);
    return parseCandidate({
      id: candidateId("physics", "levers", seed),
      roundType: "physics",
      prompt:
        "The plank weighs nothing and is held level, then let go. The marks are equally spaced. What happens?",
      options,
      answerKey,
      answerRule: `Compare weight × distance on each side: left ${moment("left")}, right ${moment("right")}. The larger side goes down; equal sides stay level.`,
      assets: { kind: "svg", svg: renderLever(scene, alt), alt },
      generator: { name: "levers", version: 1, seed, params: { scene } },
      sourceNote:
        "Generated (WitCheck lever generator). Inspired by MechBench-style lever problems.",
      review: "pending",
    });
  },
};
