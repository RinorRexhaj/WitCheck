/**
 * Records review decisions on candidates:
 *   pnpm puzzles:set-review approved altered-classic-river-boat-fits-all …
 *   pnpm puzzles:set-review rejected <id> …
 *   pnpm puzzles:set-review approved --round-type physics   (every candidate of a type)
 */
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { ROUND_TYPES, type RoundType } from "@/lib/game";
import { REVIEW_STATUSES } from "@/lib/puzzles/candidate";

import {
  CANDIDATES_DIR,
  candidatePath,
  readCandidates,
  serializeCandidate,
} from "./lib/candidate-files";

function main(): void {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { "round-type": { type: "string" } },
  });
  const [decision, ...ids] = positionals;
  if (!decision || !(REVIEW_STATUSES as readonly string[]).includes(decision)) {
    throw new Error(
      `First argument must be one of: ${REVIEW_STATUSES.join(", ")}`,
    );
  }
  const roundType = values["round-type"];
  if (roundType && !(ROUND_TYPES as readonly string[]).includes(roundType)) {
    throw new Error(`Unknown round type: ${roundType}`);
  }

  const candidates = readCandidates(CANDIDATES_DIR);
  const targets = candidates.filter(
    (c) =>
      ids.includes(c.id) ||
      (roundType !== undefined && c.roundType === (roundType as RoundType)),
  );
  const unknown = ids.filter((id) => !candidates.some((c) => c.id === id));
  if (unknown.length > 0)
    throw new Error(`Unknown candidate IDs: ${unknown.join(", ")}`);
  if (targets.length === 0) throw new Error("No candidates selected.");

  for (const candidate of targets) {
    const updated = {
      ...candidate,
      review: decision as (typeof REVIEW_STATUSES)[number],
    };
    writeFileSync(
      candidatePath(CANDIDATES_DIR, updated),
      serializeCandidate(updated),
    );
  }
  console.log(`Marked ${targets.length} candidate(s) ${decision}.`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
