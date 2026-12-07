import { describe, expect, it } from "vitest";

import { solveShell } from "@/lib/puzzles/shell/shell";
import type { ShellAsset } from "@/lib/puzzles/assets";
import { CANDIDATES_DIR, readCandidates } from "@/scripts/lib/candidate-files";

import { POSITION_KEYS, applySwap, cupAtPosition } from "./shell-logic";

/** The reveal's view: which cup lifts for the answer key after the animation. */
function cupForAnswer(asset: ShellAsset, answerKey: string): number {
  let slotOf = [0, 1, 2];
  for (const [a, b] of asset.swaps) slotOf = applySwap(slotOf, a, b);
  return cupAtPosition(slotOf, asset.trayRotation === "half-turn", answerKey);
}

const shells = readCandidates(CANDIDATES_DIR).filter(
  (c) => c.roundType === "shell_game",
);

describe("shell game cup tracking", () => {
  it("lifts the coin's cup for every shell candidate, half turns included", () => {
    expect(shells.length).toBeGreaterThan(0);
    expect(
      shells.some(
        (c) =>
          c.assets.kind === "shell" && c.assets.trayRotation === "half-turn",
      ),
    ).toBe(true);
    for (const candidate of shells) {
      const asset = candidate.assets as ShellAsset;
      // The cup at the answer's position is the one that hid the coin.
      expect(cupForAnswer(asset, candidate.answerKey), candidate.id).toBe(
        asset.start,
      );
      // And the answer key is where the independent solver says.
      expect(POSITION_KEYS[solveShell(asset)], candidate.id).toBe(
        candidate.answerKey,
      );
    }
  });

  it("maps a half turn's mirrored positions", () => {
    expect(cupAtPosition([0, 1, 2], true, "A")).toBe(2);
    expect(cupAtPosition([0, 1, 2], false, "A")).toBe(0);
    expect(cupAtPosition([0, 1, 2], false, "Z")).toBe(-1);
  });
});
