/**
 * What a model is given for a puzzle: one fixed, minimal prompt and, for
 * visual rounds, one image rendered from the same assets players see.
 */
import { createHash } from "node:crypto";

import type { PuzzleCandidate } from "./candidate";
import { renderGridPuzzle } from "./grid/grid";
import { renderShellFrames } from "./shell/shell";

/** The SVG to rasterize for the model, or null for text-only rounds. */
export function modelImageSvg(candidate: PuzzleCandidate): string | null {
  switch (candidate.assets.kind) {
    case "svg":
      return candidate.assets.svg;
    case "shell":
      return renderShellFrames(candidate.assets);
    case "grids":
      return renderGridPuzzle(candidate.assets);
    case "none":
      return null;
  }
}

const IMAGE_NOTES: Record<PuzzleCandidate["assets"]["kind"], string | null> = {
  svg: "The attached image shows the puzzle.",
  shell:
    "The attached image shows the cups at the start and then each swap in order, one numbered frame per step. The cups are identical; the coin stays under its cup as the cups move.",
  grids:
    "The attached image shows the worked examples, the test grid and the three options.",
  none: null,
};

/** The exact text to paste, the same for every model and chat. */
export function modelPrompt(candidate: PuzzleCandidate): string {
  const note = IMAGE_NOTES[candidate.assets.kind];
  return [
    candidate.prompt,
    "",
    "Options:",
    ...candidate.options.map((o) => `${o.key}) ${o.label}`),
    "",
    ...(note ? [note, ""] : []),
    "Think it through, then end your reply with one line in exactly this form:",
    "Final answer: <letter>",
  ].join("\n");
}

/** Hash of everything the model receives (prompt text and image), stored with each run. */
export function inputHash(prompt: string, image: Uint8Array | null): string {
  const hash = createHash("sha256").update(prompt, "utf8");
  if (image) hash.update(image);
  return `sha256:${hash.digest("hex")}`;
}
