import { describe, expect, it } from "vitest";

import type { PuzzleDay } from "@/lib/time";

import {
  beatBoss,
  bossSolved,
  botPar,
  maxScore,
  playerScore,
  recordByBoss,
  roundPoints,
  streak,
} from ".";

const day = (value: string) => value as PuzzleDay;
const rounds = (rates: [number, number][]) =>
  rates.map(([correct, runs], i) => ({ round: i + 1, runs, correct }));

describe("points", () => {
  it("round 5 counts double", () => {
    expect([1, 2, 3, 4, 5].map(roundPoints)).toEqual([1, 1, 1, 1, 2]);
    expect(maxScore()).toBe(6);
    expect(() => roundPoints(0)).toThrow();
    expect(() => roundPoints(6)).toThrow();
  });

  it("player score adds the points of won rounds", () => {
    expect(
      playerScore([
        { round: 1, correct: true },
        { round: 2, correct: false },
        { round: 5, correct: true },
      ]),
    ).toBe(3);
    expect(playerScore([])).toBe(0);
  });
});

describe("botPar", () => {
  it("is the expected score, rounded half-down", () => {
    // 0.5 + 0.5 + 0.5 + 0.5 + 2 × 0.5 = 3
    expect(
      botPar(
        rounds([
          [1, 2],
          [1, 2],
          [1, 2],
          [1, 2],
          [1, 2],
        ]),
      ),
    ).toEqual({
      par: 3,
      expected: 3,
      incomplete: false,
    });
    // 1 + 1 + 0.5 + 0 + 0 = 2.5 → 2
    expect(
      botPar(
        rounds([
          [3, 3],
          [3, 3],
          [1, 2],
          [0, 3],
          [0, 3],
        ]),
      ).par,
    ).toBe(2);
    // 2/3 × 4 + 2 × 2/3 = 4 exactly
    expect(
      botPar(
        rounds([
          [2, 3],
          [2, 3],
          [2, 3],
          [2, 3],
          [2, 3],
        ]),
      ).par,
    ).toBe(4);
    // 2.6 → 3
    expect(
      botPar(
        rounds([
          [3, 3],
          [3, 3],
          [3, 5],
          [0, 3],
          [0, 3],
        ]),
      ).par,
    ).toBe(3);
  });

  it("a perfect boss scores the maximum", () => {
    expect(
      botPar(
        rounds([
          [3, 3],
          [3, 3],
          [3, 3],
          [3, 3],
          [3, 3],
        ]),
      ).par,
    ).toBe(6);
  });

  it("ignores unparseable replies and refusals", () => {
    const result = botPar([
      { round: 1, runs: 4, correct: 1, unparseable: 1, refused: 2 },
      ...rounds([
        [0, 1],
        [0, 1],
        [0, 1],
        [0, 1],
      ]).map((r) => ({
        ...r,
        round: r.round + 1,
      })),
    ]);
    expect(result.expected).toBe(1);
  });

  it("flags rounds with no graded runs", () => {
    const missing = botPar(
      rounds([
        [3, 3],
        [3, 3],
        [3, 3],
        [3, 3],
      ]),
    );
    expect(missing).toMatchObject({ par: 4, incomplete: true });
    const refusedOnly = botPar([
      ...rounds([
        [3, 3],
        [3, 3],
        [3, 3],
        [3, 3],
      ]),
      { round: 5, runs: 2, correct: 0, refused: 2 },
    ]);
    expect(refusedOnly.incomplete).toBe(true);
  });
});

describe("beatBoss", () => {
  it("needs strictly more than par", () => {
    expect(beatBoss(4, 3)).toBe(true);
    expect(beatBoss(3, 3)).toBe(false);
  });
});

describe("streak", () => {
  const today = day("2026-12-07");
  it("counts consecutive days ending today", () => {
    expect(streak(["2026-12-07", "2026-12-06", "2026-12-05"], today)).toBe(3);
  });
  it("keeps a streak alive until today is played", () => {
    expect(streak(["2026-12-06", "2026-12-05"], today)).toBe(2);
  });
  it("breaks on a gap", () => {
    expect(streak(["2026-12-07", "2026-12-05"], today)).toBe(1);
    expect(streak(["2026-12-05"], today)).toBe(0);
    expect(streak([], today)).toBe(0);
  });
  it("crosses month boundaries", () => {
    expect(streak(["2026-12-01", "2026-11-30"], day("2026-12-01"))).toBe(2);
  });
});

describe("recordByBoss", () => {
  it("tallies wins and losses per boss", () => {
    const records = recordByBoss([
      { bossModelId: "a", beatBoss: true },
      { bossModelId: "a", beatBoss: false },
      { bossModelId: "a", beatBoss: true },
      { bossModelId: "b", beatBoss: false },
    ]);
    expect(records.get("a")).toEqual({ wins: 2, losses: 1 });
    expect(records.get("b")).toEqual({ wins: 0, losses: 1 });
  });
});

describe("bossSolved", () => {
  it("needs most graded runs right, ignoring unparseable replies", () => {
    expect(bossSolved({ correct: 2, graded: 3 })).toBe(true);
    expect(bossSolved({ correct: 1, graded: 2 })).toBe(false); // a tie is not solved
    expect(bossSolved({ correct: 0, graded: 0 })).toBe(false);
  });
});
