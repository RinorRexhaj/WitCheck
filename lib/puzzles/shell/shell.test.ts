import { describe, expect, it } from "vitest";

import type { ShellAsset } from "../assets";
import { assetLeaks } from "../candidate";
import { seeds } from "../generator";

import {
  POSITION_LABELS,
  renderShellFrames,
  shellSwaps,
  solveShell,
} from "./shell";

const candidates = seeds(1, 300).map((seed) => shellSwaps.generate(seed));

function asset(c: (typeof candidates)[number]): ShellAsset {
  if (c.assets.kind !== "shell") throw new Error("not a shell asset");
  return c.assets;
}

describe("shell game generator", () => {
  it("matches the independent solver on every seed", () => {
    const mismatches = candidates.filter((c) => {
      const label = c.options.find((o) => o.key === c.answerKey)!.label;
      return label !== POSITION_LABELS[solveShell(asset(c))];
    });
    expect(mismatches.map((c) => c.id)).toEqual([]);
  });

  it("uses 6–10 swaps, never undoes the previous swap, and sometimes turns the tray", () => {
    for (const c of candidates) {
      const a = asset(c);
      expect(a.swaps.length).toBeGreaterThanOrEqual(6);
      expect(a.swaps.length).toBeLessThanOrEqual(10);
      for (let i = 1; i < a.swaps.length; i += 1) {
        const pair = (s: [number, number]) => [...s].sort().join();
        expect(pair(a.swaps[i]!)).not.toBe(pair(a.swaps[i - 1]!));
      }
      for (const [x, y] of a.swaps) expect(x).not.toBe(y);
    }
    const turns = candidates.filter(
      (c) => asset(c).trayRotation === "half-turn",
    ).length;
    expect(turns).toBeGreaterThan(50);
    expect(turns).toBeLessThan(200);
  });

  it("ends in every position and keeps options in Left, Middle, Right order", () => {
    expect(new Set(candidates.map((c) => c.answerKey))).toEqual(
      new Set(["A", "B", "C"]),
    );
    for (const c of candidates) {
      expect(c.options.map((o) => o.label)).toEqual([...POSITION_LABELS]);
      expect(assetLeaks(c)).toEqual([]);
    }
  });

  it("is deterministic per seed", () => {
    expect(shellSwaps.generate(5)).toEqual(shellSwaps.generate(5));
  });

  it("solver: swaps move the coin only when its cup moves; a half turn mirrors", () => {
    const base: ShellAsset = {
      kind: "shell",
      cups: 3,
      start: 0,
      swaps: [[1, 2]],
      trayRotation: "none",
    };
    expect(solveShell(base)).toBe(0);
    expect(solveShell({ ...base, swaps: [[0, 2]] })).toBe(2);
    expect(
      solveShell({ ...base, swaps: [[0, 2]], trayRotation: "half-turn" }),
    ).toBe(0);
    // The middle stays in the middle: [0, 2] does not touch it, and a half turn keeps it central.
    expect(
      solveShell({
        ...base,
        start: 1,
        swaps: [[0, 2]],
        trayRotation: "half-turn",
      }),
    ).toBe(1);
    // Middle → right after [1, 2]; the half turn mirrors it to the left.
    expect(solveShell({ ...base, start: 1, trayRotation: "half-turn" })).toBe(
      0,
    );
  });

  it("renders one numbered frame per step", () => {
    const a = asset(candidates[0]!);
    const svg = renderShellFrames(a);
    const frames = svg.match(/<g transform=/g)?.length ?? 0;
    expect(frames).toBe(
      1 + a.swaps.length + (a.trayRotation === "half-turn" ? 1 : 0),
    );
    expect(svg).toContain("Swap 1");
  });
});
