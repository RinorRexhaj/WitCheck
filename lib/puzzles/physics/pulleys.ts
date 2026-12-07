/**
 * Pulley puzzles: ideal rope and pulleys, no friction. The pull needed to
 * hold a load still equals the load divided by the number of rope strands
 * holding up the moving part (1 for a single fixed pulley).
 */
import { parseCandidate } from "../candidate";
import { shuffleOptions } from "../options";
import { Rng } from "../random";
import { candidateId, type Generator } from "../generator";
import { label, svgDocument } from "../svg";

/** Rope strands that hold up the load (and its movable pulley, if any). */
export type PulleyScene = { strands: 1 | 2 | 3; load: number };

export type Fraction = "full" | "half" | "third" | "double";

const FRACTION_FACTOR: Record<Fraction, number> = {
  full: 1,
  half: 1 / 2,
  third: 1 / 3,
  double: 2,
};

export function fractionLabel(fraction: Fraction, load: number): string {
  const amount = Math.round(load * FRACTION_FACTOR[fraction]);
  switch (fraction) {
    case "full":
      return `The full weight (${amount} kg)`;
    case "half":
      return `Half the weight (${amount} kg)`;
    case "third":
      return `A third of the weight (${amount} kg)`;
    case "double":
      return `Twice the weight (${amount} kg)`;
  }
}

/** Independent solver: pull = load / supporting strands. */
export function solvePulley(scene: PulleyScene): number {
  return scene.load / scene.strands;
}

function pulley(cx: number, cy: number, r = 20): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2.5"/><circle cx="${cx}" cy="${cy}" r="3" fill="currentColor"/>`;
}

function ropeArcTop(cx: number, cy: number, r = 20): string {
  return `<path d="M${cx - r},${cy} A${r},${r} 0 0 1 ${cx + r},${cy}" stroke-width="2.5"/>`;
}

function ropeArcBottom(cx: number, cy: number, r = 20): string {
  return `<path d="M${cx - r},${cy} A${r},${r} 0 0 0 ${cx + r},${cy}" stroke-width="2.5"/>`;
}

function line(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width = 2.5,
): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${width}"/>`;
}

function pull(x: number, y: number): string {
  return (
    line(x, y, x, y + 34) +
    `<polyline points="${x - 7},${y + 25} ${x},${y + 36} ${x + 7},${y + 25}" stroke-width="2.5"/>` +
    label(x + 22, y + 22, "pull", 12, 600)
  );
}

function loadBox(x: number, y: number, load: number): string {
  return (
    `<rect x="${x - 32}" y="${y}" width="64" height="42" rx="4" stroke-width="2.5"/>` +
    label(x, y + 21, `${load} kg`, 14, 700)
  );
}

const CEILING = `<line x1="40" y1="24" x2="360" y2="24" stroke-width="4"/>`;

function renderPulley(scene: PulleyScene, alt: string): string {
  const parts: string[] = [CEILING];
  if (scene.strands === 1) {
    // One fixed pulley: load on the left strand, pull on the right.
    parts.push(line(200, 24, 200, 60, 2), pulley(200, 80), ropeArcTop(200, 80));
    parts.push(line(180, 80, 180, 200), loadBox(180, 200, scene.load));
    parts.push(line(220, 80, 220, 190), pull(220, 190));
  } else if (scene.strands === 2) {
    // Rope tied to the ceiling, down around the movable pulley, up over the fixed one, down to the pull.
    parts.push(line(220, 24, 220, 60, 2), pulley(220, 80), ropeArcTop(220, 80));
    parts.push(
      line(160, 24, 160, 170),
      pulley(180, 170),
      ropeArcBottom(180, 170),
    );
    parts.push(
      line(200, 170, 200, 80),
      line(240, 80, 240, 190),
      pull(240, 190),
    );
    parts.push(line(180, 170, 180, 205, 2), loadBox(180, 205, scene.load));
  } else {
    // Rope tied to the moving frame, over fixed pulley 1, around the movable pulley, over fixed pulley 2, down to the pull.
    parts.push(line(180, 24, 180, 60, 2), pulley(180, 80), ropeArcTop(180, 80));
    parts.push(line(260, 24, 260, 60, 2), pulley(260, 80), ropeArcTop(260, 80));
    parts.push(pulley(220, 175), ropeArcBottom(220, 175));
    parts.push(line(150, 205, 250, 205, 4), line(220, 175, 220, 205, 2)); // moving frame
    parts.push(line(160, 205, 160, 80)); // strand tied to the frame
    parts.push(line(200, 80, 200, 175), line(240, 175, 240, 80)); // strands around the movable pulley
    parts.push(line(280, 80, 280, 190), pull(280, 190));
    parts.push(line(200, 205, 200, 218, 2), loadBox(200, 218, scene.load));
  }
  return svgDocument(400, 270, alt, parts.join(""));
}

const ALT: Record<PulleyScene["strands"], string> = {
  1: "A single pulley fixed to the ceiling. The rope goes over it: one end holds the load, the other end is pulled down.",
  2: "A rope tied to the ceiling goes down around a pulley that carries the load, up over a pulley fixed to the ceiling, and down to where it is pulled.",
  3: "Two pulleys are fixed to the ceiling. A moving frame carries the load and a third pulley. The rope is tied to the frame, goes up over the first fixed pulley, down around the frame's pulley, up over the second fixed pulley, and down to where it is pulled.",
};

export const pulleys: Generator = {
  name: "pulleys",
  version: 1,
  roundType: "physics",
  generate(seed) {
    const rng = new Rng(seed * 2711 + 17);
    const scene: PulleyScene = {
      strands: rng.pick([1, 2, 2, 3, 3] as const),
      load: rng.pick([24, 30, 36, 48, 60]),
    };
    // By construction: the answer fraction is 1 / strands.
    const answer: Fraction =
      scene.strands === 1 ? "full" : scene.strands === 2 ? "half" : "third";
    const pool = (["full", "half", "third", "double"] as Fraction[]).filter(
      (f) => f !== answer,
    );
    const distractors = rng
      .shuffle(pool)
      .slice(0, 2)
      .map((f) => fractionLabel(f, scene.load)) as [string, string];
    const { options, answerKey } = shuffleOptions(
      rng,
      fractionLabel(answer, scene.load),
      distractors,
    );
    const alt = `${ALT[scene.strands]} The load is ${scene.load} kg.`;
    return parseCandidate({
      id: candidateId("physics", "pulleys", seed),
      roundType: "physics",
      prompt: `The rope and pulleys weigh nothing and nothing rubs. How hard must you pull to hold the ${scene.load} kg load still?`,
      options,
      answerKey,
      answerRule: `${scene.strands === 1 ? "A single fixed pulley only changes direction" : `${scene.strands} rope strands hold up the moving part`}, so the pull is ${scene.load} ÷ ${scene.strands} = ${Math.round(scene.load / scene.strands)} kg.`,
      assets: { kind: "svg", svg: renderPulley(scene, alt), alt },
      generator: { name: "pulleys", version: 1, seed, params: { scene } },
      sourceNote:
        "Generated (WitCheck pulley generator). Inspired by MechBench-style pulley problems.",
      review: "pending",
    });
  },
};
