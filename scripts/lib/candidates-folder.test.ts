/**
 * The committed puzzle candidates: every file is valid and leak-free, IDs are
 * unique, and generated candidates still match what their generator produces
 * (so the files cannot drift from the code).
 */
import { describe, expect, it } from "vitest";

import { ROUND_TYPES } from "@/lib/game";
import { assetLeaks } from "@/lib/puzzles/candidate";
import { GENERATION_PLAN, generatorByName } from "@/lib/puzzles/registry";

import { CANDIDATES_DIR, readCandidates } from "./candidate-files";

const candidates = readCandidates(CANDIDATES_DIR);

describe("committed puzzle candidates", () => {
  it("parse and have unique IDs", () => {
    expect(candidates.length).toBeGreaterThan(0);
    const ids = candidates.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never carry the answer in their assets", () => {
    for (const candidate of candidates) {
      expect(assetLeaks(candidate), candidate.id).toEqual([]);
    }
  });

  it("each have a written answer rule and a source", () => {
    for (const candidate of candidates) {
      expect(candidate.answerRule.length, candidate.id).toBeGreaterThan(10);
      expect(candidate.sourceNote.length, candidate.id).toBeGreaterThan(5);
    }
  });

  it("match their generator's current output", () => {
    for (const entry of GENERATION_PLAN) {
      const generator = generatorByName(entry.generator);
      for (const seed of entry.seeds) {
        const expected = generator.generate(seed);
        const committed = candidates.find((c) => c.id === expected.id);
        expect(
          committed,
          `${expected.id} missing; run pnpm puzzles:generate`,
        ).toBeDefined();
        expect({ ...committed!, review: "pending" }).toEqual(expected);
      }
    }
  });

  it("cover the round types planned for the pilot", () => {
    const counts = Object.fromEntries(
      ROUND_TYPES.map((t) => [
        t,
        candidates.filter((c) => c.roundType === t).length,
      ]),
    );
    expect(counts.physics).toBeGreaterThanOrEqual(20);
    expect(counts.shell_game).toBeGreaterThanOrEqual(20);
    expect(counts.grid_rule).toBeGreaterThanOrEqual(20);
    expect(counts.altered_classic).toBeGreaterThanOrEqual(20);
  });

  it("spread answers over A, B and C within each round type", () => {
    for (const type of [
      "physics",
      "shell_game",
      "grid_rule",
      "altered_classic",
    ] as const) {
      const keys = new Set(
        candidates.filter((c) => c.roundType === type).map((c) => c.answerKey),
      );
      expect(keys, type).toEqual(new Set(["A", "B", "C"]));
    }
  });
});
