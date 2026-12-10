import { asc, count, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  counters,
  dailyPlayerResults,
  dailySetRounds,
  dailySets,
  players,
  submissions,
} from "@/db/schema";
import { SEED_RAW_RESPONSE_SENTINEL, seedDay } from "@/db/seed-data";
import { createTestDb, expectPgError, type TestDb } from "@/db/test/pglite";
import type {
  RunsResponse,
  StatsResponse,
  SubmitResponse,
} from "@/lib/contracts/api";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { parsePuzzleDay } from "@/lib/time";

import { handleRuns } from "./runs";
import { getStats } from "./stats";
import { handleSubmit, type SubmitDeps } from "./submit";

const DAY = parsePuzzleDay("2026-12-07")!;
const NOW = new Date("2026-12-07T12:00:00.000Z");
const ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BOB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

let t: TestDb;
let answers: Map<number, { puzzleId: string }>;

beforeEach(async () => {
  t = await createTestDb();
  await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
  const rounds = await t.db
    .select({ round: dailySetRounds.round, puzzleId: dailySetRounds.puzzleId })
    .from(dailySetRounds)
    .orderBy(asc(dailySetRounds.round));
  answers = new Map(rounds.map((r) => [r.round, { puzzleId: r.puzzleId }]));
});

afterEach(async () => {
  await t.close();
});

function deps(overrides: Partial<SubmitDeps> = {}): SubmitDeps {
  return {
    db: t.db,
    now: NOW,
    playerId: ALICE,
    ipHash: null,
    limiter: new MemoryRateLimiter(),
    limits: { playerPerMinute: 10, ipPerMinute: 30 },
    ...overrides,
  };
}

async function submissionCount() {
  const [row] = await t.db.select({ n: count() }).from(submissions);
  return row?.n ?? 0;
}

describe("POST /api/submit", () => {
  it("grades the round and reveals the answer and bot results only in the response", async () => {
    // Seed round 1: answer B; the fake boss answered A on all 3 runs.
    const result = await handleSubmit(
      { day: DAY, round: 1, choice: "B" },
      deps(),
    );
    expect(result.status).toBe(200);
    expect(result.body as SubmitResponse).toEqual({
      round: 1,
      roundsLeft: 4,
      correct: true,
      correctAnswer: "B",
      bot: { runs: 3, correct: 0, graded: 3, modalWrongAnswer: "A" },
      credit: null,
    });
    const [player] = await t.db
      .select()
      .from(players)
      .where(eq(players.id, ALICE));
    expect(player).toBeDefined();
  });

  it("allows one answer per round, enforced by the database", async () => {
    expect(
      (await handleSubmit({ day: DAY, round: 1, choice: "A" }, deps())).status,
    ).toBe(200);
    const again = await handleSubmit(
      { day: DAY, round: 1, choice: "B" },
      deps(),
    );
    expect(again).toEqual({ status: 409, body: { error: "already_answered" } });
    expect(await submissionCount()).toBe(1);
    const stats = await getStats(t.db, DAY);
    expect(stats.allTime).toEqual({ correct: 0, wrong: 1 });
  });

  it("records the day's result once, after the last round, and never reveals the par", async () => {
    // Seed answers: B, A, C, B, A. Par 2. Alice gets rounds 1, 2 and 5 right: 1 + 1 + 2 = 4.
    const choices = ["B", "A", "A", "A", "A"];
    for (const [index, choice] of choices.entries()) {
      const result = await handleSubmit(
        { day: DAY, round: index + 1, choice },
        deps(),
      );
      expect(result.status).toBe(200);
      const body = result.body as SubmitResponse;
      expect(body.roundsLeft).toBe(4 - index);
      expect(JSON.stringify(body)).not.toMatch(/par/i);
      const recorded = await t.db.select().from(dailyPlayerResults);
      expect(recorded).toHaveLength(index === 4 ? 1 : 0);
    }
    const [result] = await t.db.select().from(dailyPlayerResults);
    expect(result).toMatchObject({
      playerId: ALICE,
      score: 4,
      botPar: 2,
      beatBoss: true,
    });
    const keys = Object.fromEntries(
      (await t.db.select().from(counters)).map((c) => [c.key, c.value]),
    );
    expect(keys["days:beat"]).toBe(1);
    expect(keys[`day:${DAY}:days:beat`]).toBe(1);
    expect(keys["days:lost"]).toBeUndefined();
  });

  it("counts a tie with the par as a loss", async () => {
    // Rounds 1 and 2 right (1 + 1 = 2), par 2.
    for (const [index, choice] of ["B", "A", "A", "A", "B"].entries())
      await handleSubmit({ day: DAY, round: index + 1, choice }, deps());
    const [result] = await t.db.select().from(dailyPlayerResults);
    expect(result).toMatchObject({ score: 2, beatBoss: false });
  });

  it("never plays a day without a par: the database refuses one", async () => {
    // A published day needs a par, and a set par never changes (0007).
    expect(
      await expectPgError(t.db.update(dailySets).set({ botPar: null })),
    ).toBe("23001");
  });

  it("rejects any day other than today in UTC", async () => {
    const yesterday = await handleSubmit(
      { day: "2026-12-06", round: 1, choice: "B" },
      deps(),
    );
    expect(yesterday).toEqual({ status: 409, body: { error: "day_closed" } });
    // 23:59:59.999Z on the 7th is still the 7th; 00:00Z on the 8th is not.
    const late = deps({ now: new Date("2026-12-07T23:59:59.999Z") });
    expect(
      (await handleSubmit({ day: DAY, round: 2, choice: "A" }, late)).status,
    ).toBe(200);
    const next = deps({
      now: new Date("2026-12-08T00:00:00.000Z"),
      playerId: BOB,
    });
    expect(
      (await handleSubmit({ day: DAY, round: 2, choice: "A" }, next)).body,
    ).toEqual({
      error: "day_closed",
    });
  });

  it.each([
    [{ day: DAY, round: 1 }],
    [{ day: DAY, round: 6, choice: "A" }],
    [{ day: DAY, round: 1, choice: "a" }],
    [{ day: "2026-02-30", round: 1, choice: "A" }],
    [{ day: DAY, round: 1, choice: "A", answerKey: "A" }],
    ["not an object"],
  ])("rejects an invalid body %j", async (body) => {
    expect(await handleSubmit(body, deps())).toEqual({
      status: 400,
      body: { error: "invalid_request" },
    });
  });

  it("rejects a choice that is not one of the options, without writing", async () => {
    const result = await handleSubmit(
      { day: DAY, round: 1, choice: "D" },
      deps(),
    );
    expect(result).toEqual({ status: 400, body: { error: "invalid_choice" } });
    expect(await submissionCount()).toBe(0);
    expect(await t.db.select().from(players)).toEqual([]);
  });

  it("requires a player cookie", async () => {
    const result = await handleSubmit(
      { day: DAY, round: 1, choice: "A" },
      deps({ playerId: null }),
    );
    expect(result).toEqual({ status: 400, body: { error: "missing_player" } });
  });

  it("returns 404 when today's set is not published", async () => {
    await t.db
      .update(dailySets)
      .set({ publishedAt: null })
      .where(eq(dailySets.puzzleDay, DAY));
    expect(
      (await handleSubmit({ day: DAY, round: 1, choice: "A" }, deps())).body,
    ).toEqual({
      error: "no_daily_set",
    });
  });

  it("rate-limits a known player", async () => {
    const limiter = new MemoryRateLimiter();
    const shared = deps({
      limiter,
      limits: { playerPerMinute: 2, ipPerMinute: 100 },
    });
    // A brand-new ID writes no per-player row: it has nothing to protect yet.
    await handleSubmit({ day: DAY, round: 1, choice: "A" }, shared);
    expect(limiter.size).toBe(0);
    await handleSubmit({ day: DAY, round: 2, choice: "A" }, shared);
    await handleSubmit({ day: DAY, round: 3, choice: "A" }, shared);
    const fourth = await handleSubmit(
      { day: DAY, round: 4, choice: "A" },
      shared,
    );
    expect(fourth.status).toBe(429);
    expect(fourth.body).toEqual({ error: "rate_limited" });
    expect(Number(fourth.headers?.["Retry-After"])).toBeGreaterThanOrEqual(1);
    expect(await submissionCount()).toBe(3);
  });

  it("checks the IP before the player, so a blocked IP writes no player rows", async () => {
    const limiter = new MemoryRateLimiter();
    const blocked = deps({
      limiter,
      ipHash: "ip-1",
      limits: { playerPerMinute: 100, ipPerMinute: 1 },
    });
    await handleSubmit({ day: DAY, round: 1, choice: "A" }, blocked);
    await handleSubmit({ day: DAY, round: 2, choice: "A" }, blocked);
    expect(
      (await handleSubmit({ day: DAY, round: 3, choice: "A" }, blocked)).status,
    ).toBe(429);
    // Only the IP window exists: the known player was never reached.
    expect(limiter.size).toBe(1);
  });

  it("rate-limits per IP across players", async () => {
    const limiter = new MemoryRateLimiter();
    const limits = { playerPerMinute: 100, ipPerMinute: 1 };
    const first = await handleSubmit(
      { day: DAY, round: 1, choice: "A" },
      deps({ limiter, limits, ipHash: "ip-1" }),
    );
    const second = await handleSubmit(
      { day: DAY, round: 1, choice: "A" },
      deps({ limiter, limits, ipHash: "ip-1", playerId: BOB }),
    );
    expect(first.status).toBe(200);
    expect(second.status).toBe(429);
  });
});

describe("GET /api/runs", () => {
  it("is forbidden until the player has submitted that round", async () => {
    const puzzle = answers.get(1)!.puzzleId;
    expect(await handleRuns({ puzzle }, { db: t.db, playerId: ALICE })).toEqual(
      {
        status: 403,
        body: { error: "forbidden" },
      },
    );

    await handleSubmit({ day: DAY, round: 1, choice: "A" }, deps());
    const result = await handleRuns({ puzzle }, { db: t.db, playerId: ALICE });
    expect(result.status).toBe(200);
    const body = result.body as RunsResponse;
    expect(body.model.modelId).toBe("fake-boss-model");
    expect(body.runs).toHaveLength(3);
    expect(body.runs[0]?.rawResponse).toContain(SEED_RAW_RESPONSE_SENTINEL);

    // Another round's runs stay hidden, and so do the runs for another player.
    const round2 = answers.get(2)!.puzzleId;
    expect(
      (await handleRuns({ puzzle: round2 }, { db: t.db, playerId: ALICE }))
        .status,
    ).toBe(403);
    expect(
      (await handleRuns({ puzzle }, { db: t.db, playerId: BOB })).status,
    ).toBe(403);
  });

  it("validates the query", async () => {
    expect(
      (await handleRuns({ puzzle: "nope" }, { db: t.db, playerId: ALICE }))
        .status,
    ).toBe(400);
    expect((await handleRuns({}, { db: t.db, playerId: ALICE })).status).toBe(
      400,
    );
  });

  it("is forbidden without a player cookie", async () => {
    const puzzle = answers.get(1)!.puzzleId;
    expect(
      (await handleRuns({ puzzle }, { db: t.db, playerId: null })).status,
    ).toBe(403);
  });
});

describe("GET /api/stats", () => {
  it("counts graded answers all-time and per UTC day", async () => {
    await handleSubmit({ day: DAY, round: 1, choice: "B" }, deps()); // correct
    await handleSubmit({ day: DAY, round: 2, choice: "B" }, deps()); // wrong (answer A)
    await handleSubmit(
      { day: DAY, round: 1, choice: "B" },
      deps({ playerId: BOB }),
    ); // correct
    const stats: StatsResponse = await getStats(t.db, DAY);
    expect(stats).toEqual({
      allTime: { correct: 2, wrong: 1 },
      today: { day: DAY, correct: 2, wrong: 1 },
      games: { allTime: { beat: 0, lost: 0 }, today: { beat: 0, lost: 0 } },
    });
  });

  it("is zero before anyone has played", async () => {
    expect(await getStats(t.db, DAY)).toEqual({
      allTime: { correct: 0, wrong: 0 },
      today: { day: DAY, correct: 0, wrong: 0 },
      games: { allTime: { beat: 0, lost: 0 }, today: { beat: 0, lost: 0 } },
    });
  });

  it("counts finished games for the tug-of-war", async () => {
    // Seed answers B, A, C, B, A; par 2. Alice wins (6), Bob loses (0).
    for (const [round, choice] of ["B", "A", "C", "B", "A"].entries())
      await handleSubmit({ day: DAY, round: round + 1, choice }, deps());
    for (const [round, choice] of ["A", "B", "A", "A", "B"].entries())
      await handleSubmit(
        { day: DAY, round: round + 1, choice },
        deps({ playerId: BOB }),
      );
    expect((await getStats(t.db, DAY)).games).toEqual({
      allTime: { beat: 1, lost: 1 },
      today: { beat: 1, lost: 1 },
    });
  });
});
