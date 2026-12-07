/**
 * Reads and writes puzzle candidates in `puzzles/candidates/<round-type>/<id>.json`.
 * Writing keeps the human review decision unless the puzzle's content changed,
 * in which case the review goes back to "pending".
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { parseCandidate, type PuzzleCandidate } from "@/lib/puzzles/candidate";

export const CANDIDATES_DIR = "puzzles/candidates";

export function candidatePath(
  root: string,
  candidate: PuzzleCandidate,
): string {
  return join(root, candidate.roundType, `${candidate.id}.json`);
}

export function serializeCandidate(candidate: PuzzleCandidate): string {
  return `${JSON.stringify(candidate, null, 2)}\n`;
}

/** Everything except the review decision. */
function contentOf(candidate: PuzzleCandidate): string {
  return JSON.stringify({ ...candidate, review: null });
}

export function readCandidates(root: string): PuzzleCandidate[] {
  if (!existsSync(root)) return [];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir).sort()) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (entry.endsWith(".json")) files.push(path);
    }
  };
  walk(root);
  return files.map((file) => {
    try {
      const candidate = parseCandidate(JSON.parse(readFileSync(file, "utf8")));
      const expected = `${candidate.id}.json`;
      if (!file.endsWith(expected))
        throw new Error(`file name must be ${expected}`);
      return candidate;
    } catch (error) {
      throw new Error(
        `${file}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  });
}

export type WriteResult = "created" | "unchanged" | "updated" | "review-reset";

export function writeCandidate(
  root: string,
  candidate: PuzzleCandidate,
): WriteResult {
  const path = candidatePath(root, candidate);
  mkdirSync(join(root, candidate.roundType), { recursive: true });
  if (!existsSync(path)) {
    writeFileSync(path, serializeCandidate(candidate));
    return "created";
  }
  const previous = parseCandidate(JSON.parse(readFileSync(path, "utf8")));
  if (contentOf(previous) === contentOf(candidate)) return "unchanged";
  const reviewReset = previous.review !== "pending";
  writeFileSync(path, serializeCandidate({ ...candidate, review: "pending" }));
  return reviewReset ? "review-reset" : "updated";
}
