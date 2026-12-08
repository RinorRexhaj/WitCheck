import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseCandidate, type PuzzleCandidate } from "@/lib/puzzles/candidate";

import { importCandidates } from "./candidates";
import { puzzles } from "./schema";
import { createTestDb, type TestDb } from "./test/pglite";

function candidate(
  id: string,
  review: PuzzleCandidate["review"],
  prompt = "How many crossings?",
): PuzzleCandidate {
  return parseCandidate({
    id,
    roundType: "altered_classic",
    prompt,
    options: [
      { key: "A", label: "One" },
      { key: "B", label: "Three" },
      { key: "C", label: "Seven" },
    ],
    answerKey: "A",
    answerRule: "The boat fits everyone, so one crossing.",
    assets: { kind: "none" },
    generator: null,
    sourceNote: "Test",
    review,
  });
}

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
});

afterEach(async () => {
  await t.close();
});

describe("importCandidates", () => {
  it("imports approved as approved and pending as draft, skipping rejected", async () => {
    const summary = await importCandidates(t.db, [
      candidate("altered-classic-a-0001", "approved"),
      candidate("altered-classic-b-0001", "pending"),
      candidate("altered-classic-c-0001", "rejected"),
    ]);
    expect(summary).toEqual({
      imported: 2,
      skippedRejected: 1,
      unchangedLocked: 0,
    });
    const rows = await t.db
      .select({
        slug: puzzles.slug,
        status: puzzles.status,
        rule: puzzles.answerRule,
      })
      .from(puzzles);
    expect(rows).toEqual(
      expect.arrayContaining([
        {
          slug: "altered-classic-a-0001",
          status: "approved",
          rule: expect.any(String),
        },
        {
          slug: "altered-classic-b-0001",
          status: "draft",
          rule: expect.any(String),
        },
      ]),
    );
  });

  it("updates drafts on re-import and is idempotent", async () => {
    await importCandidates(t.db, [
      candidate("altered-classic-a-0001", "pending"),
    ]);
    await importCandidates(t.db, [
      candidate("altered-classic-a-0001", "approved", "Edited prompt"),
    ]);
    await importCandidates(t.db, [
      candidate("altered-classic-a-0001", "approved", "Edited prompt"),
    ]);
    const rows = await t.db.select().from(puzzles);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      prompt: "Edited prompt",
      status: "approved",
    });
  });

  it("never changes a published puzzle", async () => {
    await importCandidates(t.db, [
      candidate("altered-classic-a-0001", "approved"),
    ]);
    await t.db
      .update(puzzles)
      .set({ status: "published" })
      .where(eq(puzzles.slug, "altered-classic-a-0001"));
    const summary = await importCandidates(t.db, [
      candidate("altered-classic-a-0001", "approved", "Sneaky edit"),
    ]);
    expect(summary.unchangedLocked).toBe(1);
    const [row] = await t.db.select().from(puzzles);
    expect(row?.prompt).toBe("How many crossings?");
  });

  it("refuses a candidate whose assets leak the answer", async () => {
    const leaky = parseCandidate({
      ...candidate("physics-x-0001", "approved"),
      roundType: "physics",
      options: [
        { key: "A", label: "Left" },
        { key: "B", label: "Middle" },
        { key: "C", label: "Right" },
      ],
      assets: {
        kind: "svg",
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><title>Left</title></svg>',
        alt: "Cups",
      },
    });
    await expect(importCandidates(t.db, [leaky])).rejects.toThrow(
      /appears in the diagram/,
    );
  });
});
