/**
 * Writes what the API runner may send for every approved or pending puzzle
 * (`pnpm eval:plan` runs this first; the runner leaves pending ones out unless
 * asked): `pipeline/work/pack.json` and one PNG per visual puzzle.
 * Gitignored and rebuilt each time. The prompt and picture are the same ones
 * the manual test pack uses; answers are left out.
 */
import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  inputHash,
  modelImageSvg,
  modelPrompt,
} from "@/lib/puzzles/model-input";

import { CANDIDATES_DIR, readCandidates } from "./lib/candidate-files";
import { svgToPng } from "./lib/png";

const WORK_DIR = "pipeline/work";
const IMAGE_DIR = join(WORK_DIR, "images");

rmSync(IMAGE_DIR, { recursive: true, force: true });
mkdirSync(IMAGE_DIR, { recursive: true });

const puzzles = readCandidates(CANDIDATES_DIR)
  .filter((c) => c.review !== "rejected")
  .sort((a, b) => a.id.localeCompare(b.id))
  .map((candidate) => {
    const prompt = modelPrompt(candidate);
    const svg = modelImageSvg(candidate);
    const png = svg ? svgToPng(svg, 1200) : null;
    const image = png ? `images/${candidate.id}.png` : null;
    if (png && image) writeFileSync(join(WORK_DIR, image), png);
    return {
      id: candidate.id,
      roundType: candidate.roundType,
      review: candidate.review,
      prompt,
      image,
      optionKeys: candidate.options.map((o) => o.key),
      inputHash: inputHash(prompt, png),
      // The picture's source, not its pixels: fonts differ between computers,
      // and that must not look like a changed puzzle.
      contentHash: `sha256:${createHash("sha256")
        .update(prompt)
        .update("\0")
        .update(svg ?? "")
        .digest("hex")}`,
    };
  });

writeFileSync(
  join(WORK_DIR, "pack.json"),
  `${JSON.stringify({ puzzles }, null, 2)}\n`,
);
console.log(`Prepared ${puzzles.length} puzzles in ${WORK_DIR}.`);
