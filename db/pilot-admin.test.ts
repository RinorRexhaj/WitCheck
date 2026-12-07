import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parsePuzzleDay } from "@/lib/time";

import { excludeSessions } from "./pilot-admin";
import {
  pilotResponses,
  pilotSessionPuzzles,
  pilotSessions,
  puzzles,
} from "./schema";
import { seedDay } from "./seed-data";
import { createTestDb, type TestDb } from "./test/pglite";

const TEST = "11111111-1111-4111-8111-111111111111";
const REAL = "22222222-2222-4222-8222-222222222222";
const MISSING = "33333333-3333-4333-8333-333333333333";

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await seedDay(t.db, parsePuzzleDay("2026-12-07")!);
  const [puzzle] = await t.db.select({ id: puzzles.id }).from(puzzles).limit(1);
  await t.db.insert(pilotSessions).values([{ id: TEST }, { id: REAL }]);
  await t.db
    .insert(pilotSessionPuzzles)
    .values({ sessionId: TEST, position: 1, puzzleId: puzzle!.id });
  await t.db.insert(pilotResponses).values({
    sessionId: TEST,
    puzzleId: puzzle!.id,
    choice: "A",
    isCorrect: true,
    ms: 900,
  });
});
afterEach(async () => {
  await t.close();
});

async function excluded() {
  return (await t.db.select().from(pilotSessions))
    .filter((s) => s.excludedAt !== null)
    .map((s) => ({ id: s.id, reason: s.excludedReason }));
}

describe("excludeSessions", () => {
  it("marks sessions excluded with a reason, and reports unknown IDs", async () => {
    const result = await excludeSessions(t.db, [TEST, MISSING], {
      reason: "e2e test",
    });
    expect(result).toEqual({
      changed: [{ id: TEST, answers: 1 }],
      unknown: [MISSING],
    });
    expect(await excluded()).toEqual([{ id: TEST, reason: "e2e test" }]);
    // Nothing is deleted.
    expect(await t.db.select().from(pilotResponses)).toHaveLength(1);
  });

  it("can be undone", async () => {
    await excludeSessions(t.db, [TEST, REAL]);
    await excludeSessions(t.db, [REAL], { undo: true });
    expect(await excluded()).toEqual([{ id: TEST, reason: null }]);
  });
});
