import { describe, expect, it } from "vitest";

import type { RoundType } from "@/lib/game";

import {
  isHard,
  planRotation,
  visualKind,
  visualTrick,
  type RotationPuzzle,
} from "./rotation";

const make = (
  roundType: RoundType,
  name: string,
  count: number,
  correct: number,
): RotationPuzzle[] =>
  Array.from({ length: count }, (_, i) => ({
    slug: `${name}-${String(i + 1).padStart(4, "0")}`,
    roundType,
    correct,
    graded: 10,
  }));

const bank = [
  ...make("physics", "physics-gears", 8, 10),
  ...make("altered_classic", "altered-classic", 8, 10),
  ...make("shell_game", "shell-game", 8, 10),
  ...make("grid_rule", "grid-rule", 8, 10),
  ...make("visual", "visual-apple", 5, 3),
  ...make("visual", "visual-vines", 3, 5),
  ...make("visual", "visual-biscuits", 2, 4),
  ...make("visual", "visual-stamp", 4, 7),
  ...make("visual", "visual-lake", 4, 10),
  ...make("visual", "visual-fence", 4, 6),
  ...make("visual", "visual-robot", 4, 6),
];
const bySlug = new Map(bank.map((p) => [p.slug, p]));

describe("planRotation", () => {
  const days = planRotation(bank, 10);

  it("uses every puzzle at most once, in the shape of a day", () => {
    expect(new Set(days.flatMap((d) => d.rounds)).size).toBe(50);
    for (const { rounds } of days) {
      const types = rounds.map((s) => bySlug.get(s)!.roundType);
      expect(types.slice(3)).toEqual(["visual", "visual"]);
      expect(types.slice(0, 3)).not.toContain("visual");
      expect(new Set(types.slice(0, 3)).size).toBe(3);
    }
  });

  it("ends every day on a hard puzzle, and every day can be won", () => {
    for (const { rounds, par } of days) {
      expect(isHard(bySlug.get(rounds[4]!)!)).toBe(true);
      expect(par).toBeLessThanOrEqual(5);
    }
    expect(days.filter((d) => d.par <= 4).length).toBeGreaterThanOrEqual(7);
  });

  it("never shows the same trick twice in a day", () => {
    for (const { rounds } of days)
      expect(visualTrick(rounds[3]!)).not.toBe(visualTrick(rounds[4]!));
  });

  it("gives the same plan again, and says when there aren't enough", () => {
    expect(planRotation(bank, 10)).toEqual(days);
    expect(() => planRotation(bank, 11)).toThrow(/hard visual/);
  });
});

it("reads a puzzle's kind and trick from its slug", () => {
  expect(visualKind("visual-turned-tray-0003")).toBe("turned-tray");
  expect(visualTrick("visual-turned-tray-0003")).toBe(
    visualTrick("visual-biscuits-0001"),
  );
  expect(visualTrick("visual-fence-0001")).toBe("fence");
});
