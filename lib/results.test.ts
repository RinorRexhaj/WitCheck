import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SEED_MODEL_ID, seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { handleSubmit, type SubmitDeps } from "@/lib/api/submit";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { parsePuzzleDay } from "@/lib/time";

import {
  botSolved,
  loadDayResult,
  loadDaysHumansWon,
  loadGlobalTally,
  loadPlayerRecord,
  vsBoss,
} from "./results";

const DAY = parsePuzzleDay("2026-12-07")!;
const YESTERDAY = parsePuzzleDay("2026-12-06")!;
const ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BOB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CAROL = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await seedDay(t.db, YESTERDAY, new Date("2026-12-05T00:00:00.000Z"));
  await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
});
afterEach(async () => {
  await t.close();
});

function deps(playerId: string, now: string): SubmitDeps {
  return {
    db: t.db,
    now: new Date(now),
    playerId,
    ipHash: null,
    limiter: new MemoryRateLimiter(),
    limits: { playerPerMinute: 100, ipPerMinute: 100 },
  };
}

async function play(playerId: string, day: string, choices: string[]) {
  for (const [index, choice] of choices.entries())
    await handleSubmit(
      { day, round: index + 1, choice },
      deps(playerId, `${day}T12:00:00.000Z`),
    );
}

// Seed answers: B, A, C, B, A. The fake boss solves rounds 3 and 4: par 2.
describe("loadDayResult", () => {
  it("returns nothing for a scheduled day that isn't published yet", async () => {
    await t.client.exec(
      `update daily_sets set published_at = null where puzzle_day = '${DAY}'`,
    );
    expect(await loadDayResult(t.db, ALICE, DAY)).toBeNull();
    await t.client.exec(
      `update daily_sets set published_at = now() + interval '1 hour' where puzzle_day = '${DAY}'`,
    );
    expect(await loadDayResult(t.db, ALICE, DAY)).toBeNull();
  });

  it("reveals only answered rounds and hides the par until the end", async () => {
    await play(ALICE, DAY, ["B", "C"]);
    const result = await loadDayResult(t.db, ALICE, DAY);
    expect(result!.rounds.map((r) => r.round)).toEqual([1, 2]);
    expect(result!.rounds[1]).toMatchObject({
      choice: "C",
      correct: false,
      correctAnswer: "A",
      points: 1,
    });
    expect(result).toMatchObject({
      finished: false,
      score: 1,
      par: null,
      beatBoss: null,
    });
    expect(JSON.stringify(result)).not.toContain('"round":3');
  });

  it("shows score, par and the outcome once finished", async () => {
    await play(ALICE, DAY, ["B", "A", "A", "A", "A"]);
    const result = await loadDayResult(t.db, ALICE, DAY);
    expect(result).toMatchObject({
      finished: true,
      score: 4,
      maxScore: 6,
      par: 2,
      beatBoss: true,
    });
    expect(result!.rounds.map((r) => botSolved(r.bot))).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
  });

  it("reveals nothing without a player", async () => {
    const result = await loadDayResult(t.db, null, DAY);
    expect(result!.rounds).toEqual([]);
  });
});

describe("loadPlayerRecord", () => {
  it("tracks the streak, record against each boss and rounds won", async () => {
    await play(ALICE, YESTERDAY, ["B", "A", "C", "B", "A"]); // 6 > 2: win
    await play(ALICE, DAY, ["A", "B", "A", "A", "B"]); // 0: loss
    const record = await loadPlayerRecord(t.db, ALICE, DAY, SEED_MODEL_ID);
    expect(record).toMatchObject({
      streak: 2,
      daysPlayed: 2,
      bossesSlain: 1,
      roundsWon: { correct: 5, total: 10 },
      vsBoss: { wins: 1, losses: 1 },
    });
    expect(record!.byBoss).toHaveLength(1);
    expect(await loadPlayerRecord(t.db, BOB, DAY)).toBeNull();
  });
});

describe("loadGlobalTally", () => {
  it("counts finished days won and lost", async () => {
    await play(ALICE, DAY, ["B", "A", "C", "B", "A"]);
    await play(BOB, DAY, ["A", "B", "A", "A", "B"]);
    await play(BOB, YESTERDAY, ["B", "A", "C", "B", "A"]);
    expect(await loadGlobalTally(t.db, DAY)).toEqual({
      allTime: { beat: 2, lost: 1 },
      today: { beat: 1, lost: 1 },
      playersToday: 2,
      daysHumansWon: 1,
    });
  });
});

describe("loadDaysHumansWon", () => {
  it("counts only days where wins outnumber losses (a tie is not a win)", async () => {
    // Yesterday: 1 win, 1 loss (tie). Today: 2 wins, 1 loss.
    await play(ALICE, YESTERDAY, ["B", "A", "C", "B", "A"]);
    await play(BOB, YESTERDAY, ["A", "B", "A", "A", "B"]);
    expect(await loadDaysHumansWon(t.db)).toBe(0);
    await play(ALICE, DAY, ["B", "A", "C", "B", "A"]);
    expect(await loadDaysHumansWon(t.db)).toBe(1);
    await play(BOB, DAY, ["A", "B", "A", "A", "B"]);
    expect(await loadDaysHumansWon(t.db)).toBe(0); // 1–1 today
    await play(CAROL, DAY, ["B", "A", "C", "B", "A"]);
    expect(await loadDaysHumansWon(t.db)).toBe(1);
  });

  it("ignores counters of days without a daily set", async () => {
    await t.client.exec(
      "insert into counters values ('day:2026-01-01:days:beat', 9)",
    );
    expect(await loadDaysHumansWon(t.db)).toBe(0);
  });
});

describe("players on a day", () => {
  it("counts each player once, on their first answer of the day", async () => {
    expect((await loadGlobalTally(t.db, DAY)).playersToday).toBe(0);
    await play(ALICE, DAY, ["B"]);
    expect((await loadGlobalTally(t.db, DAY)).playersToday).toBe(1);
    await play(ALICE, DAY, ["B", "A", "C"]); // round 1 again is refused
    await play(BOB, DAY, ["A", "B"]);
    expect((await loadGlobalTally(t.db, DAY)).playersToday).toBe(2);
    expect((await loadGlobalTally(t.db, YESTERDAY)).playersToday).toBe(0);
  });
});

describe("vsBoss", () => {
  it("picks the wins and losses against one boss", async () => {
    await play(ALICE, DAY, ["B", "A", "C", "B", "A"]);
    const record = (await loadPlayerRecord(t.db, ALICE, DAY))!;
    expect(vsBoss(record, SEED_MODEL_ID, true).vsBoss).toEqual({
      wins: 1,
      losses: 0,
    });
    expect(vsBoss(record, "nobody", true).vsBoss).toEqual({
      wins: 0,
      losses: 0,
    });
  });

  it('adds up every boss while the main screens only say "the boss"', async () => {
    await play(ALICE, DAY, ["B", "A", "C", "B", "A"]);
    const record = (await loadPlayerRecord(t.db, ALICE, DAY))!;
    const [first] = record.byBoss;
    const two = {
      ...record,
      byBoss: [first!, { ...first!, modelId: "older", wins: 2, losses: 3 }],
    };
    expect(vsBoss(two, "nobody", false).vsBoss).toEqual({ wins: 3, losses: 3 });
  });
});
