/**
 * Builds the model test pack for manual chat testing (`pnpm pilot:pack`).
 *
 *   pnpm pilot:pack --models opus-5.5:flagship,sonnet-5.5:balanced [--per-category 12] [--include-pending] [--chats 3]
 *
 * Writes, for each selected puzzle, `pilot/pack/<id>/prompt.txt` and `image.png`
 * (gitignored, regenerated each time), `pilot/manifest.json` (committed), and
 * an empty result file per model and chat in `pilot/results/` (committed once
 * filled). Existing result files are never overwritten.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { ROUND_TYPES } from "@/lib/game";
import {
  inputHash,
  modelImageSvg,
  modelPrompt,
} from "@/lib/puzzles/model-input";
import { Rng } from "@/lib/puzzles/random";

import { CANDIDATES_DIR, readCandidates } from "./lib/candidate-files";
import { svgToPng } from "./lib/png";
import { TIERS, resultTemplate, type ModelSpec } from "./lib/result-template";

const PACK_DIR = "pilot/pack";
const RESULTS_DIR = "pilot/results";
const MANIFEST = "pilot/manifest.json";

function parseModels(value: string | undefined): ModelSpec[] {
  if (!value)
    throw new Error(
      "Pass --models label:tier,… e.g. --models opus-5.5:flagship,sonnet-5.5:balanced",
    );
  return value.split(",").map((entry) => {
    const [label, tier] = entry.split(":").map((s) => s.trim());
    if (!label || !/^[a-z0-9.-]+$/.test(label))
      throw new Error(
        `Bad model label: ${entry} (use lowercase, digits, . and -)`,
      );
    if (!tier || !(TIERS as readonly string[]).includes(tier)) {
      throw new Error(`Bad tier for ${label}: use one of ${TIERS.join(", ")}`);
    }
    return { label, tier: tier as ModelSpec["tier"] };
  });
}

function main(): void {
  const { values } = parseArgs({
    options: {
      models: { type: "string" },
      "per-category": { type: "string" },
      "include-pending": { type: "boolean", default: false },
      chats: { type: "string", default: "3" },
      seed: { type: "string", default: "1" },
    },
  });
  const models = parseModels(values.models);
  const chats = Number(values.chats);
  if (!Number.isInteger(chats) || chats < 1 || chats > 10)
    throw new Error("--chats must be 1–10");
  const perCategory = values["per-category"]
    ? Number(values["per-category"])
    : Infinity;

  const all = readCandidates(CANDIDATES_DIR).filter(
    (c) =>
      c.review === "approved" ||
      (values["include-pending"] && c.review === "pending"),
  );
  const rng = new Rng(Number(values.seed));
  const selected = ROUND_TYPES.flatMap((type) =>
    rng.shuffle(all.filter((c) => c.roundType === type)).slice(0, perCategory),
  );
  if (selected.length === 0) {
    throw new Error(
      "No candidates selected. Approve some first (pnpm puzzles:set-review), or pass --include-pending.",
    );
  }

  rmSync(PACK_DIR, { recursive: true, force: true });
  let created = 0;
  const manifestPuzzles = selected.map((candidate) => {
    const dir = join(PACK_DIR, candidate.id);
    mkdirSync(dir, { recursive: true });
    const prompt = modelPrompt(candidate);
    const svg = modelImageSvg(candidate);
    const png = svg ? svgToPng(svg, 1200) : null;
    writeFileSync(join(dir, "prompt.txt"), `${prompt}\n`);
    if (png) writeFileSync(join(dir, "image.png"), png);
    for (const model of models) {
      mkdirSync(join(RESULTS_DIR, model.label), { recursive: true });
      for (let chat = 1; chat <= chats; chat += 1) {
        const file = join(
          RESULTS_DIR,
          model.label,
          `${candidate.id}__chat${chat}.md`,
        );
        if (!existsSync(file)) {
          writeFileSync(file, resultTemplate(candidate.id, model, chat));
          created += 1;
        }
      }
    }
    return {
      id: candidate.id,
      roundType: candidate.roundType,
      inputHash: inputHash(prompt, png),
      image: png !== null,
    };
  });

  writeFileSync(
    MANIFEST,
    `${JSON.stringify({ chatsPerModel: chats, models, puzzles: manifestPuzzles }, null, 2)}\n`,
  );
  console.log(
    `Pack: ${selected.length} puzzles in ${PACK_DIR}; ${created} new result files in ${RESULTS_DIR} (${models.length} models × ${chats} chats).`,
  );
}

main();
