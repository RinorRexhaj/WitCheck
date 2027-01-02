import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  TOKEN_NAMES,
  TOKENS,
  contrastRatio,
  type Theme,
  type TokenName,
} from "./tokens";

const THEMES: Theme[] = ["light", "dark"];

// WCAG 2.2 AA: 4.5:1 for normal text, 3:1 for UI components and graphics.
const TEXT_PAIRS: [TokenName, TokenName][] = [
  ["ink", "bg"],
  ["ink", "surface"],
  ["ink", "sunken"],
  ["ink", "raised"],
  ["ink", "field"],
  ["ink", "chip"],
  ["accent-soft-fg", "accent-soft"], // selected answer option, filled badges
  ["muted", "bg"],
  ["muted", "sunken"],
  ["muted", "surface"],
  ["muted", "raised"],
  ["muted", "field"], // placeholders
  ["muted", "chip"],
  ["accent", "bg"], // humans' score and "Won"
  ["accent", "sunken"],
  ["accent", "surface"],
  ["accent", "raised"],
  ["btn-fg", "btn"],
  ["bg", "accent"], // ticks on filled squares
  ["danger", "surface"],
  ["danger", "raised"],
];

const UI_PAIRS: [TokenName, TokenName][] = [
  // Borders of buttons, options and fields. `line` and `faint` are left out:
  // they only decorate, and nothing depends on seeing them.
  ["control", "bg"],
  ["control", "sunken"],
  ["control", "surface"],
  ["control", "raised"],
  ["control", "field"],
  ["accent", "surface"], // tug-of-war fill, solved squares, selected border
  ["accent", "accent-soft"],
  ["dash", "bg"], // empty-state border
  ["dash", "surface"],
  ["ink", "surface"], // outlined "missed" squares
];

describe("design tokens meet WCAG 2.2 AA contrast", () => {
  for (const theme of THEMES) {
    for (const [fg, bg] of TEXT_PAIRS) {
      it(`${theme}: ${fg} text on ${bg} is at least 4.5:1`, () => {
        expect(
          contrastRatio(TOKENS[theme][fg], TOKENS[theme][bg]),
        ).toBeGreaterThanOrEqual(4.5);
      });
    }
    for (const [fg, bg] of UI_PAIRS) {
      it(`${theme}: ${fg} against ${bg} is at least 3:1`, () => {
        expect(
          contrastRatio(TOKENS[theme][fg], TOKENS[theme][bg]),
        ).toBeGreaterThanOrEqual(3);
      });
    }
  }

  it("computes known ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

describe("globals.css matches the tokens", () => {
  const css = readFileSync(
    join(import.meta.dirname, "../../app/globals.css"),
    "utf8",
  );

  function block(selector: string): string {
    const start = css.indexOf(`${selector} {`);
    if (start === -1) throw new Error(`missing ${selector} block`);
    return css.slice(start, css.indexOf("}", start));
  }

  const blocks: Record<Theme, string> = {
    light: block(":root"),
    dark: block(".dark"),
  };

  for (const theme of THEMES) {
    it(`defines every ${theme} token with the DESIGN.md value`, () => {
      for (const name of TOKEN_NAMES) {
        const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6});`).exec(
          blocks[theme],
        );
        expect(match?.[1]?.toLowerCase(), `--${name}`).toBe(
          TOKENS[theme][name],
        );
      }
    });
  }
});
