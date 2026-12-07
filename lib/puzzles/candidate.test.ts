import { describe, expect, it } from "vitest";

import { parseAssets } from "./assets";
import { assetLeaks, parseCandidate } from "./candidate";
import { shuffleOptions } from "./options";
import { Rng } from "./random";
import { candidateId, seeds } from "./registry";

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';

function physics(overrides: Record<string, unknown> = {}): unknown {
  return {
    id: "physics-test-0001",
    roundType: "physics",
    prompt: "Gear A turns clockwise. Which way does gear C turn?",
    options: [
      { key: "A", label: "Clockwise" },
      { key: "B", label: "Counter-clockwise" },
      { key: "C", label: "It can't turn" },
    ],
    answerKey: "A",
    answerRule: "Meshed gears alternate direction; C is two steps from A.",
    assets: {
      kind: "svg",
      svg: SVG,
      alt: "Three meshed gears labelled A to C in a row.",
    },
    generator: { name: "test", version: 1, seed: 1, params: {} },
    sourceNote: "Generated (test)",
    review: "pending",
    ...overrides,
  };
}

describe("candidate schema", () => {
  it("accepts a valid candidate", () => {
    expect(parseCandidate(physics()).id).toBe("physics-test-0001");
  });

  it.each([
    [
      "an answer field inside assets",
      { assets: { kind: "svg", svg: SVG, alt: "x", answer: "A" } },
    ],
    ["assets of another round type", { assets: { kind: "none" } }],
    [
      "options out of order",
      {
        options: [
          { key: "B", label: "x" },
          { key: "A", label: "y" },
          { key: "C", label: "z" },
        ],
      },
    ],
    [
      "duplicate option labels",
      {
        options: [
          { key: "A", label: "Same" },
          { key: "B", label: "same" },
          { key: "C", label: "z" },
        ],
      },
    ],
    ["an answer that is not an option", { answerKey: "D" }],
    ["a missing answer rule", { answerRule: "" }],
    ["an unknown top-level field", { solution: "A" }],
    ["an invalid id", { id: "Physics Test" }],
  ])("rejects %s", (_label, overrides) => {
    expect(() => parseCandidate(physics(overrides))).toThrow();
  });
});

describe("asset schemas", () => {
  it.each([
    "<svg><script>alert(1)</script></svg>",
    '<svg><rect onload="alert(1)"/></svg>',
    "<svg><foreignObject><div/></foreignObject></svg>",
    '<svg><a href="javascript:alert(1)"/></svg>',
  ])("rejects unsafe SVG %s", (svg) => {
    expect(() =>
      parseAssets("physics", { kind: "svg", svg, alt: "x" }),
    ).toThrow();
  });

  it("validate each round type strictly", () => {
    expect(parseAssets("altered_classic", { kind: "none" })).toEqual({
      kind: "none",
    });
    expect(() =>
      parseAssets("altered_classic", { kind: "none", hint: "A" }),
    ).toThrow();
    expect(() =>
      parseAssets("shell_game", {
        kind: "shell",
        cups: 3,
        start: 0,
        swaps: [[0, 3]],
        trayRotation: "none",
      }),
    ).toThrow();
    expect(() =>
      parseAssets("grid_rule", {
        kind: "grids",
        examples: [{ input: [[1, 0]], output: [[0, 1]] }],
        test: [[1, 0]],
        optionGrids: {},
      }),
    ).toThrow(); // needs at least two examples
    expect(() =>
      parseAssets("grid_rule", {
        kind: "grids",
        examples: [
          { input: [[1, 0], [0]], output: [[0, 1]] },
          { input: [[1]], output: [[1]] },
        ],
        test: [[1]],
        optionGrids: { A: [[1]] },
      }),
    ).toThrow(); // ragged grid
  });
});

describe("assetLeaks", () => {
  it("flags the answer label written into a diagram", () => {
    const candidate = parseCandidate(
      physics({
        options: [
          { key: "A", label: "Left" },
          { key: "B", label: "Middle" },
          { key: "C", label: "Right" },
        ],
        assets: {
          kind: "svg",
          svg: SVG.replace("</svg>", "<text>left</text></svg>"),
          alt: "Three cups.",
        },
      }),
    );
    expect(assetLeaks(candidate)).toEqual([
      expect.stringContaining("appears in the diagram"),
    ]);
  });

  it("does not flag labels that are part of other options", () => {
    // "Clockwise" is inside "Counter-clockwise", so its presence says nothing.
    const candidate = parseCandidate(
      physics({
        assets: { kind: "svg", svg: SVG, alt: "Gear A turns clockwise." },
      }),
    );
    expect(assetLeaks(candidate)).toEqual([]);
  });
});

describe("helpers", () => {
  it("Rng is deterministic per seed", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect(Array.from({ length: 5 }, () => a.int(0, 100))).toEqual(
      Array.from({ length: 5 }, () => b.int(0, 100)),
    );
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
  });

  it("shuffleOptions spreads the answer over A, B and C", () => {
    const rng = new Rng(7);
    const keys = new Set(
      Array.from(
        { length: 60 },
        () => shuffleOptions(rng, "right", ["wrong 1", "wrong 2"]).answerKey,
      ),
    );
    expect(keys).toEqual(new Set(["A", "B", "C"]));
  });

  it("builds candidate IDs and seed ranges", () => {
    expect(candidateId("shell_game", "swaps", 7)).toBe("shell-game-swaps-0007");
    expect(seeds(3, 5)).toEqual([3, 4, 5]);
  });
});
