import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseCandidate, type PuzzleCandidate } from "@/lib/puzzles/candidate";

import {
  candidatePath,
  readCandidates,
  writeCandidate,
} from "./candidate-files";
import { svgToPng } from "./png";

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="none" stroke="currentColor"/></svg>';

const base: PuzzleCandidate = parseCandidate({
  id: "altered-classic-test-0001",
  roundType: "altered_classic",
  prompt: "A farmer has a boat that fits everyone. How many crossings?",
  options: [
    { key: "A", label: "One" },
    { key: "B", label: "Three" },
    { key: "C", label: "Seven" },
  ],
  answerKey: "A",
  answerRule: "Everyone fits, so one crossing.",
  assets: { kind: "none" },
  generator: null,
  sourceNote: "Test",
  review: "pending",
});

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "witcheck-candidates-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("candidate files", () => {
  it("round-trips a candidate", () => {
    expect(writeCandidate(root, base)).toBe("created");
    expect(readCandidates(root)).toEqual([base]);
    expect(
      readFileSync(candidatePath(root, base), "utf8").endsWith("}\n"),
    ).toBe(true);
  });

  it("keeps the review decision when content is unchanged", () => {
    writeCandidate(root, { ...base, review: "approved" });
    expect(writeCandidate(root, base)).toBe("unchanged");
    expect(readCandidates(root)[0]?.review).toBe("approved");
  });

  it("resets an approval when the content changes", () => {
    writeCandidate(root, { ...base, review: "approved" });
    expect(writeCandidate(root, { ...base, prompt: "Changed prompt" })).toBe(
      "review-reset",
    );
    const [stored] = readCandidates(root);
    expect(stored?.review).toBe("pending");
    expect(stored?.prompt).toBe("Changed prompt");
  });

  it("rejects a file whose name does not match its id, naming the file", () => {
    writeCandidate(root, base);
    const wrongName = join(root, "altered_classic", "renamed.json");
    writeFileSync(wrongName, readFileSync(candidatePath(root, base), "utf8"));
    expect(() => readCandidates(root)).toThrow(
      /renamed\.json: file name must be/,
    );
  });

  it("rejects invalid content, naming the file", () => {
    writeCandidate(root, base);
    writeFileSync(
      candidatePath(root, base),
      JSON.stringify({ ...base, answerKey: "D" }),
    );
    expect(() => readCandidates(root)).toThrow(
      /altered-classic-test-0001\.json/,
    );
  });
});

describe("svgToPng", () => {
  it("renders a PNG", () => {
    const png = svgToPng(SVG, 64);
    expect(png.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  });
});
