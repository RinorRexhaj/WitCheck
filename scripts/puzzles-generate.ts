/**
 * Generates puzzle candidates from GENERATION_PLAN into puzzles/candidates
 * (`pnpm puzzles:generate`). Deterministic: re-running changes nothing unless
 * a generator changed. Hand-written candidates are left alone.
 */
import { assetLeaks } from "@/lib/puzzles/candidate";
import { GENERATION_PLAN, generatorByName } from "@/lib/puzzles/registry";

import {
  CANDIDATES_DIR,
  readCandidates,
  writeCandidate,
  type WriteResult,
} from "./lib/candidate-files";

function main(): void {
  const counts: Record<WriteResult, number> = {
    created: 0,
    unchanged: 0,
    updated: 0,
    "review-reset": 0,
  };
  const produced = new Set<string>();

  for (const entry of GENERATION_PLAN) {
    const generator = generatorByName(entry.generator);
    for (const seed of entry.seeds) {
      const candidate = generator.generate(seed);
      const leaks = assetLeaks(candidate);
      if (leaks.length > 0)
        throw new Error(`${candidate.id}: ${leaks.join("; ")}`);
      produced.add(candidate.id);
      const result = writeCandidate(CANDIDATES_DIR, candidate);
      counts[result] += 1;
      if (result === "review-reset") {
        console.log(
          `  ${candidate.id}: content changed, review reset to pending`,
        );
      }
    }
  }

  const stale = readCandidates(CANDIDATES_DIR).filter(
    (c) => c.generator !== null && !produced.has(c.id),
  );
  for (const candidate of stale) {
    console.log(
      `  ${candidate.id}: no longer in the generation plan (left in place)`,
    );
  }

  console.log(
    `Generated ${produced.size} candidates: ${counts.created} new, ${counts.updated + counts["review-reset"]} changed, ${counts.unchanged} unchanged.`,
  );
}

main();
