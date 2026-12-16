import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createShare, newShareId } from "@/db/day-result";
import { shares } from "@/db/schema";
import { SEED_MODEL_ID, seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { handleSubmit } from "@/lib/api/submit";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { loadDayResult } from "@/lib/results";
import { parsePuzzleDay } from "@/lib/time";

import { loadSharedResult } from "./share-page";

const DAY = parsePuzzleDay("2026-12-07")!;
const ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BOB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
/** Viewed on a later day: everything is shown. */
const LATER = { today: parsePuzzleDay("2026-12-08")!, viewerId: null };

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

async function play(choices: string[], playerId = ALICE) {
  for (const [index, choice] of choices.entries())
    await handleSubmit(
      { day: DAY, round: index + 1, choice },
      {
        db: t.db,
        now: new Date("2026-12-07T12:00:00.000Z"),
        playerId,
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

describe("createShare", () => {
  it("retries with a new ID when the random one is taken", async () => {
    await play(["B", "A", "A", "A", "A"]);
    await play(["B"], BOB); // Bob exists as a player
    const [taken] = await t.db.select().from(shares);
    const ids = [taken!.id, "Zz9Zz9Zz9Z"];
    await createShare(t.db, BOB, DAY, () => ids.shift()!);
    const bob = (await t.db.select().from(shares)).find(
      (s) => s.playerId === BOB,
    );
    expect(bob?.id).toBe("Zz9Zz9Zz9Z");
  });

  it("creates nothing new when the player already has a share", async () => {
    await play(["B", "A", "A", "A", "A"]);
    await createShare(t.db, ALICE, DAY, () => "Zz9Zz9Zz9Z");
    expect(await t.db.select().from(shares)).toHaveLength(1);
  });
});

describe("loadSharedResult", () => {
  it("returns only scores and squares", async () => {
    // Seed answers B, A, C, B, A; par 2. Alice: rounds 1, 2 and 5 → 4.
    await play(["B", "A", "A", "A", "A"]);
    const [share] = await t.db.select().from(shares);
    const shared = await loadSharedResult(t.db, share!.id, LATER);
    expect(shared).toEqual({
      day: DAY,
      card: {
        gameNumber: 340,
        bossName: "the AI boss (flagship)",
        score: 4,
        par: 2,
        meRounds: [true, true, false, false, true],
        aiRounds: [false, false, true, true, false],
      },
      boss: {
        modelId: SEED_MODEL_ID,
        displayName: "[FAKE BOSS]",
        provider: "fake",
        tier: "flagship",
      },
      bossHidden: false,
      dayTally: { beat: 1, lost: 0 },
    });
    expect(JSON.stringify(shared)).not.toMatch(SECRET);
    expect(JSON.stringify(shared)).not.toContain(ALICE);
  });

  it("hides the boss's side on the same day from a viewer who has not finished", async () => {
    await play(["B", "A", "A", "A", "A"]);
    const [share] = await t.db.select().from(shares);
    for (const viewerId of [null, BOB]) {
      const shared = await loadSharedResult(t.db, share!.id, {
        today: DAY,
        viewerId,
      });
      expect(shared!.bossHidden).toBe(true);
      expect(shared!.card.par).toBeNull();
      expect(shared!.card.aiRounds).toBeNull();
      expect(shared!.card.score).toBe(4);
      expect(shared!.card.meRounds).toEqual([true, true, false, false, true]);
      expect(JSON.stringify(shared)).not.toMatch(/"par":2/);
    }
    // Bob part-way through still sees nothing of the boss.
    await play(["B", "A"], BOB);
    const partial = await loadSharedResult(t.db, share!.id, {
      today: DAY,
      viewerId: BOB,
    });
    expect(partial!.bossHidden).toBe(true);
  });

  it("shows the boss's side on the same day once the viewer has finished", async () => {
    await play(["B", "A", "A", "A", "A"]);
    await play(["A", "A", "C", "B", "A"], BOB);
    const [share] = (await t.db.select().from(shares)).filter(
      (s) => s.playerId === ALICE,
    );
    const shared = await loadSharedResult(t.db, share!.id, {
      today: DAY,
      viewerId: BOB,
    });
    expect(shared!.bossHidden).toBe(false);
    expect(shared!.card.par).toBe(2);
    expect(shared!.card.aiRounds).toEqual([false, false, true, true, false]);
  });

  it("returns null for unknown or malformed IDs", async () => {
    expect(await loadSharedResult(t.db, "AAAAAAAAAA", LATER)).toBeNull();
    expect(await loadSharedResult(t.db, "../etc", LATER)).toBeNull();
    expect(await loadSharedResult(t.db, "", LATER)).toBeNull();
  });
});
