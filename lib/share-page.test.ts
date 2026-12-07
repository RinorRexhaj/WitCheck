import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { newShareId } from "@/db/day-result";
import { shares } from "@/db/schema";
import { seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { handleSubmit } from "@/lib/api/submit";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { loadDayResult } from "@/lib/results";
import { parsePuzzleDay } from "@/lib/time";

import { loadSharedResult } from "./share-page";

const DAY = parsePuzzleDay("2026-12-07")!;
const ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

/** Keys that must never be in a public share (CLAUDE.md rule 1). */
const SECRET =
  /answerKey|correctAnswer|choice|rawResponse|modalWrongAnswer|puzzleId|playerId/;

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
});
afterEach(async () => {
  await t.close();
});

async function play(choices: string[]) {
  for (const [index, choice] of choices.entries())
    await handleSubmit(
      { day: DAY, round: index + 1, choice },
      {
        db: t.db,
        now: new Date("2026-12-07T12:00:00.000Z"),
        playerId: ALICE,
        ipHash: null,
        limiter: new MemoryRateLimiter(),
        limits: { playerPerMinute: 100, ipPerMinute: 100 },
      },
    );
}

describe("share IDs", () => {
  it("are 10 random base62 characters", () => {
    const ids = new Set(Array.from({ length: 200 }, newShareId));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[0-9A-Za-z]{10}$/);
  });

  it("are created once, when the day is finished", async () => {
    await play(["B", "A", "A", "A"]);
    expect(await t.db.select().from(shares)).toHaveLength(0);
    expect((await loadDayResult(t.db, ALICE, DAY))!.shareId).toBeNull();
    await play(["B", "A", "A", "A", "A"]); // rounds 1–4 again are refused
    const rows = await t.db.select().from(shares);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).not.toContain(ALICE.slice(0, 8));
    expect((await loadDayResult(t.db, ALICE, DAY))!.shareId).toBe(rows[0]!.id);
  });
});

describe("loadSharedResult", () => {
  it("returns only scores and squares", async () => {
    // Seed answers B, A, C, B, A; par 2. Alice: rounds 1, 2 and 5 → 4.
    await play(["B", "A", "A", "A", "A"]);
    const [share] = await t.db.select().from(shares);
    const shared = await loadSharedResult(t.db, share!.id);
    expect(shared).toEqual({
      day: DAY,
      card: {
        gameNumber: 340,
        bossName: "[FAKE BOSS]",
        score: 4,
        par: 2,
        meRounds: [true, true, false, false, true],
        aiRounds: [false, false, true, true, false],
      },
      dayTally: { beat: 1, lost: 0 },
    });
    expect(JSON.stringify(shared)).not.toMatch(SECRET);
    expect(JSON.stringify(shared)).not.toContain(ALICE);
  });

  it("returns null for unknown or malformed IDs", async () => {
    expect(await loadSharedResult(t.db, "AAAAAAAAAA")).toBeNull();
    expect(await loadSharedResult(t.db, "../etc")).toBeNull();
    expect(await loadSharedResult(t.db, "")).toBeNull();
  });
});
