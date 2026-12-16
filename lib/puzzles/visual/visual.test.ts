import { describe, expect, it } from "vitest";

import { parseAssets } from "../assets";
import { assetLeaks } from "../candidate";
import { GENERATION_PLAN } from "../registry";
import { scatter, type P } from "./kit";
import { IDEA_SOURCES } from "./sources";
import { VISUAL_GENERATORS } from ".";

const planned = GENERATION_PLAN.filter((p) =>
  VISUAL_GENERATORS.some((g) => g.name === p.generator),
);

it("has 100 different types, with more of five of them, every one with its source", () => {
  const names = VISUAL_GENERATORS.map((g) => g.name);
  expect(new Set(names).size).toBe(100);
  expect(Object.keys(IDEA_SOURCES).sort()).toEqual([...names].sort());
  expect(planned.flatMap((p) => p.seeds)).toHaveLength(150);
});

describe.each(VISUAL_GENERATORS.map((g) => [g.name, g] as const))(
  "%s",
  (_, generator) => {
    it("draws the same puzzle from the same seed, and a safe one from any", () => {
      const pictures = new Set<string>();
      for (const seed of [1, 2, 3, 4]) {
        const puzzle = generator.generate(seed);
        expect(generator.generate(seed)).toEqual(puzzle);
        expect(assetLeaks(puzzle)).toEqual([]);
        expect(puzzle.review).toBe("pending");
        const assets = parseAssets("visual", puzzle.assets);
        if (assets.kind !== "svg") throw new Error("expected a drawing");
        // White areas need the paper card in dark mode.
        expect(assets.paper).toBe(true);
        expect(assets.svg).not.toMatch(/NaN|undefined|Infinity/);
        pictures.add(assets.svg);
      }
      // Simple types, such as two discs to compare, have few versions.
      expect(pictures.size).toBeGreaterThan(1);
    }, 60_000);
  },
);

it("doesn't give the answer away by the order marks are drawn in", () => {
  const marks: [P, string][] = [
    [[50, 90], "answer"],
    [[10, 20], "first"],
    [[80, 20], "second"],
  ];
  expect(scatter(marks)).toBe("firstsecondanswer");
  expect(scatter([...marks].reverse())).toBe(scatter(marks));
});

it("spreads the right answers over A, B and C", () => {
  const keys = planned.flatMap((p) => {
    const generator = VISUAL_GENERATORS.find((g) => g.name === p.generator)!;
    return p.seeds.map((seed) => generator.generate(seed).answerKey);
  });
  for (const key of ["A", "B", "C"])
    expect(keys.filter((k) => k === key).length).toBeGreaterThan(22);
}, 60_000);
