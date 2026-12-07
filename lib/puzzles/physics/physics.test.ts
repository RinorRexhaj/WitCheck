import { describe, expect, it } from "vitest";

import { assetLeaks, type PuzzleCandidate } from "../candidate";
import { seeds, type Generator } from "../generator";

import {
  OUTCOME_LABELS,
  gearsJam,
  gearsLoop,
  gearsRow,
  sceneIsUnambiguous,
  solveGears,
  type GearScene,
} from "./gears";
import { LEVER_LABELS, levers, solveLever, type LeverScene } from "./levers";
import {
  fractionLabel,
  pulleys,
  solvePulley,
  type PulleyScene,
} from "./pulleys";

const SEEDS = seeds(1, 300);

function answerLabel(candidate: PuzzleCandidate): string {
  return candidate.options.find((o) => o.key === candidate.answerKey)!.label;
}

function scene<T>(candidate: PuzzleCandidate): T {
  return (candidate.generator!.params as { scene: T }).scene;
}

/** What the independent solver says the answer label should be. */
const solvers: Record<string, (c: PuzzleCandidate) => string> = {
  "gears-row": (c) => OUTCOME_LABELS[solveGears(scene<GearScene>(c))],
  "gears-loop": (c) => OUTCOME_LABELS[solveGears(scene<GearScene>(c))],
  "gears-jam": (c) => OUTCOME_LABELS[solveGears(scene<GearScene>(c))],
  levers: (c) => LEVER_LABELS[solveLever(scene<LeverScene>(c))],
  pulleys: (c) => {
    const s = scene<PulleyScene>(c);
    const pull = solvePulley(s);
    const fraction =
      pull === s.load ? "full" : pull === s.load / 2 ? "half" : "third";
    return fractionLabel(fraction, s.load);
  },
};

const GENERATORS: Generator[] = [
  gearsRow,
  gearsLoop,
  gearsJam,
  levers,
  pulleys,
];

describe.each(GENERATORS.map((g) => [g.name, g] as const))(
  "%s",
  (name, generator) => {
    const candidates = SEEDS.map((seed) => generator.generate(seed));

    it("matches the independent solver on every seed", () => {
      const mismatches = candidates.filter(
        (c) => answerLabel(c) !== solvers[name]!(c),
      );
      expect(mismatches.map((c) => c.id)).toEqual([]);
    });

    it("produces valid candidates with no answer leaks", () => {
      for (const candidate of candidates) {
        expect(candidate.roundType).toBe("physics");
        expect(assetLeaks(candidate), candidate.id).toEqual([]);
        expect(candidate.assets.kind).toBe("svg");
      }
    });

    it("is deterministic per seed", () => {
      expect(generator.generate(7)).toEqual(generator.generate(7));
      expect(generator.generate(7)).not.toEqual(generator.generate(8));
    });

    it("spreads the answer over positions A, B and C", () => {
      expect(new Set(candidates.map((c) => c.answerKey))).toEqual(
        new Set(["A", "B", "C"]),
      );
    });
  },
);

describe("gear scenes", () => {
  it("are unambiguous: gears either mesh or are clearly apart", () => {
    for (const generator of [gearsRow, gearsLoop, gearsJam]) {
      for (const seed of SEEDS) {
        const c = generator.generate(seed);
        expect(sceneIsUnambiguous(scene<GearScene>(c)), c.id).toBe(true);
      }
    }
  });

  it("cover turning and locked outcomes", () => {
    const outcomes = (g: Generator) =>
      new Set(
        SEEDS.map((seed) => solveGears(scene<GearScene>(g.generate(seed)))),
      );
    expect(outcomes(gearsLoop)).toEqual(
      new Set(["clockwise", "counter-clockwise", "locked"]),
    );
    expect(outcomes(gearsJam)).toEqual(
      new Set(["clockwise", "counter-clockwise", "locked"]),
    );
    expect(outcomes(gearsRow)).toEqual(
      new Set(["clockwise", "counter-clockwise"]),
    );
  });

  it("solver: an odd ring locks, a bolted gear locks its train, a separate train does not", () => {
    const g = (label: string, x: number, y: number, bolted = false) => ({
      label,
      x,
      y,
      r: 20,
      bolted,
    });
    const triangle: GearScene = {
      gears: [g("A", 0, 0), g("B", 40, 0), g("C", 20, Math.sqrt(1200))],
      driver: "A",
      clockwise: true,
      asked: "B",
    };
    expect(solveGears(triangle)).toBe("locked");
    const line: GearScene = {
      gears: [g("A", 0, 0), g("B", 40, 0), g("C", 80, 0), g("D", 0, 200, true)],
      driver: "A",
      clockwise: true,
      asked: "C",
    };
    expect(solveGears(line)).toBe("clockwise");
    expect(solveGears({ ...line, asked: "B" })).toBe("counter-clockwise");
    const jammed = {
      ...line,
      gears: line.gears.map((gear) =>
        gear.label === "B" ? { ...gear, bolted: true } : gear,
      ),
    };
    expect(solveGears(jammed)).toBe("locked");
  });
});

describe("levers", () => {
  it("cover all three outcomes, including heavier-side-rises scenes", () => {
    const scenes = SEEDS.map((seed) =>
      scene<LeverScene>(levers.generate(seed)),
    );
    expect(new Set(scenes.map(solveLever))).toEqual(
      new Set(["left", "right", "level"]),
    );
    const counterintuitive = scenes.filter((s) => {
      const outcome = solveLever(s);
      if (outcome === "level") return false;
      const mass = (side: "left" | "right") =>
        s.boxes.filter((b) => b.side === side).reduce((t, b) => t + b.mass, 0);
      const rising = outcome === "left" ? "right" : "left";
      return mass(rising) > mass(outcome);
    });
    expect(counterintuitive.length).toBeGreaterThan(SEEDS.length / 4);
  });

  it("solver compares weight × distance", () => {
    expect(
      solveLever({
        boxes: [
          { side: "left", distance: 2, mass: 6 },
          { side: "right", distance: 3, mass: 4 },
        ],
      }),
    ).toBe("level");
    expect(
      solveLever({
        boxes: [
          { side: "left", distance: 1, mass: 9 },
          { side: "right", distance: 5, mass: 2 },
        ],
      }),
    ).toBe("right");
  });
});

describe("pulleys", () => {
  it("cover one, two and three supporting strands", () => {
    const strands = new Set(
      SEEDS.map((seed) => scene<PulleyScene>(pulleys.generate(seed)).strands),
    );
    expect(strands).toEqual(new Set([1, 2, 3]));
  });
});
