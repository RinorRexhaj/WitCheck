import { asc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { handleSubmit } from "@/lib/api/submit";
import { SOLE_BOSS, type RoundType } from "@/lib/game";
import { parseCandidate } from "@/lib/puzzles/candidate";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { botPar } from "@/lib/scoring";
import { parsePuzzleDay } from "@/lib/time";

import { importCandidates } from "./candidates";
import {
  FAKE_RUN_MARKER,
  bonusRoundType,
  fakeModelId,
  ladderTier,
  scheduleDay,
} from "./schedule";
import {
  dailySetRounds,
  dailySets,
  pilotSessionPuzzles,
  pilotSessions,
  modelResults,
  modelRuns,
  models,
  puzzles,
} from "./schema";
import { setPar } from "./par";
import { SEED_ASSETS, seedDay } from "./seed-data";
import {
  counters,
  dailyPlayerResults,
  players,
  shares,
  submissions,
} from "./schema";
import { createTestDb, expectPgError, type TestDb } from "./test/pglite";

const MONDAY = parsePuzzleDay("2026-12-07")!;
const SATURDAY = parsePuzzleDay("2026-12-12")!;

async function addPuzzles(
  t: TestDb,
  roundType: RoundType,
  count: number,
  review: "approved" | "pending" = "approved",
) {
  const prefix = roundType.replace("_", "-");
  await importCandidates(
    t.db,
    Array.from({ length: count }, (_, i) =>
      parseCandidate({
        id: `${prefix}-test-${review}-${String(i).padStart(4, "0")}`,
        roundType,
        prompt: `Prompt ${roundType} ${i}`,
        options: [
          { key: "A", label: "Clockwise" },
          { key: "B", label: "Counter" },
          { key: "C", label: "Jammed" },
        ],
        answerKey: "A",
        answerRule: "A is right.",
        assets: SEED_ASSETS[roundType],
        generator: null,
        sourceNote: "Test",
        review,
      }),
    ),
  );
}

async function addBank(t: TestDb, perType = 3) {
  for (const type of [
    "physics",
    "altered_classic",
    "shell_game",
    "grid_rule",
  ] as const)
    await addPuzzles(t, type, perType);
}

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

describe("ladder and rotation", () => {
  it("follows the weekly ladder", () => {
    expect(ladderTier(MONDAY)).toBe("lightweight");
    expect(ladderTier(parsePuzzleDay("2026-12-08")!)).toBe("lightweight");
    expect(ladderTier(parsePuzzleDay("2026-12-09")!)).toBe("balanced");
    expect(ladderTier(parsePuzzleDay("2026-12-11")!)).toBe("balanced");
    expect(ladderTier(SATURDAY)).toBe("flagship");
    expect(ladderTier(parsePuzzleDay("2026-12-13")!)).toBe("flagship");
  });

  it("rotates the bonus round through the four types", () => {
    expect([0, 1, 2, 3, 4].map(bonusRoundType)).toEqual([
      "physics",
      "altered_classic",
      "shell_game",
      "grid_rule",
      "physics",
    ]);
  });
});

describe("scheduleDay", () => {
  it("picks unused approved puzzles with fake runs and a matching par", async () => {
    await addBank(t);
    await addPuzzles(t, "physics", 2, "pending");
    const summary = await scheduleDay(t.db, {
      day: MONDAY,
      fakeRuns: 4,
      publish: true,
    });
    expect(summary.gameNumber).toBe(340);
    expect(summary.bossModelId).toBe(fakeModelId("lightweight"));
    expect(summary.fakeRuns).toBe(20);
    expect(summary.rounds.map((r) => r.roundType)).toEqual([
      "physics",
      "altered_classic",
      "shell_game",
      "grid_rule",
      bonusRoundType(340),
    ]);
    expect(new Set(summary.rounds.map((r) => r.slug)).size).toBe(5);
    expect(summary.rounds.every((r) => r.slug?.includes("-approved-"))).toBe(
      true,
    );

    const rounds = await t.db
      .select({
        round: dailySetRounds.round,
        status: puzzles.status,
        runs: modelResults.runs,
        correct: modelResults.correct,
      })
      .from(dailySetRounds)
      .innerJoin(puzzles, eq(puzzles.id, dailySetRounds.puzzleId))
      .innerJoin(
        modelResults,
        eq(modelResults.puzzleId, dailySetRounds.puzzleId),
      )
      .orderBy(asc(dailySetRounds.round));
    expect(rounds.every((r) => r.status === "published")).toBe(true);
    expect(rounds.every((r) => r.runs === 4)).toBe(true);
    expect(summary.botPar).toBe(botPar(rounds).par);

    const [set] = await t.db.select().from(dailySets);
    expect(set!.botPar).toBe(summary.botPar);
    expect(set!.publishedAt?.toISOString()).toBe("2026-12-07T00:00:00.000Z");

    const runs = await t.db.select().from(modelRuns);
    expect(
      runs.every(
        (r) => r.source === "fake" && r.rawResponse.includes(FAKE_RUN_MARKER),
      ),
    ).toBe(true);
    const [boss] = await t.db
      .select()
      .from(models)
      .where(eq(models.modelId, summary.bossModelId));
    expect(boss).toMatchObject({ provider: "fake", tier: "lightweight" });
  });

  it("never reuses a puzzle on a later day", async () => {
    await addBank(t, 3); // day 1 uses 2 physics (bonus), day 2 uses 2 altered classics
    const first = await scheduleDay(t.db, {
      day: MONDAY,
      publish: false,
      fakeRuns: 1,
    });
    const second = await scheduleDay(t.db, {
      day: parsePuzzleDay("2026-12-08")!,
      publish: false,
      fakeRuns: 1,
    });
    const slugs = [...first.rounds, ...second.rounds].map((r) => r.slug);
    expect(new Set(slugs).size).toBe(10);
    await expect(
      scheduleDay(t.db, {
        day: parsePuzzleDay("2026-12-09")!,
        publish: false,
        fakeRuns: 1,
      }),
    ).rejects.toThrow(/No unused approved/);
  });

  it("never schedules a puzzle shown in the pilot, unless only a test session saw it", async () => {
    await addBank(t, 4);
    const physics = await t.db
      .select({ id: puzzles.id, slug: puzzles.slug })
      .from(puzzles)
      .where(eq(puzzles.roundType, "physics"))
      .orderBy(asc(puzzles.slug));
    // A real tester saw the first two physics puzzles; only an excluded test
    // session saw the third.
    const [tester] = await t.db
      .insert(pilotSessions)
      .values({})
      .returning({ id: pilotSessions.id });
    const [test] = await t.db
      .insert(pilotSessions)
      .values({ excludedAt: new Date(), excludedReason: "test" })
      .returning({ id: pilotSessions.id });
    await t.db.insert(pilotSessionPuzzles).values([
      { sessionId: tester!.id, position: 1, puzzleId: physics[0]!.id },
      { sessionId: tester!.id, position: 2, puzzleId: physics[1]!.id },
      { sessionId: test!.id, position: 1, puzzleId: physics[2]!.id },
    ]);
    const day = await scheduleDay(t.db, {
      day: MONDAY,
      publish: false,
      fakeRuns: 1,
    });
    const slugs = day.rounds.map((r) => r.slug);
    // Monday has two physics rounds (the bonus): the two left are picked,
    // including the one only a test session saw.
    expect(slugs).toEqual(
      expect.arrayContaining([physics[2]!.slug, physics[3]!.slug]),
    );
    expect(slugs).not.toContain(physics[0]!.slug);
    expect(slugs).not.toContain(physics[1]!.slug);
  });

  it("leaves par empty without bot results and the day unpublished", async () => {
    await addBank(t);
    await t.db.insert(models).values({
      modelId: "real-flagship",
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    const summary = await scheduleDay(t.db, {
      day: SATURDAY,
      publish: false,
      soleBoss: null,
    });
    expect(summary.bossModelId).toBe("real-flagship");
    expect(summary.botPar).toBeNull();
    // A real boss's results are left as the pipeline wrote them.
    expect(await t.db.select().from(modelResults)).toEqual([]);
    const [set] = await t.db.select().from(dailySets);
    expect(set!.publishedAt).toBeNull();
  });

  it("refuses to publish a day without a par", async () => {
    await addBank(t);
    await t.db.insert(models).values({
      modelId: "real-flagship",
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    await expect(
      scheduleDay(t.db, { day: SATURDAY, publish: true, soleBoss: null }),
    ).rejects.toThrow(/Not publishing.*daily:set-par/);
    expect(await t.db.select().from(dailySets)).toEqual([]);
  });

  it("refuses to overwrite a day, and replaces a seed day only when asked", async () => {
    await addBank(t);
    await seedDay(t.db, MONDAY);
    await expect(
      scheduleDay(t.db, { day: MONDAY, publish: true, fakeRuns: 1 }),
    ).rejects.toThrow(/--replace-seed/);
    await scheduleDay(t.db, {
      day: MONDAY,
      publish: true,
      fakeRuns: 1,
      replaceSeed: true,
    });
    await expect(
      scheduleDay(t.db, {
        day: MONDAY,
        publish: true,
        fakeRuns: 1,
        replaceSeed: true,
      }),
    ).rejects.toThrow(/already scheduled/);
  });

  it("replaces a seed day someone already finished (shares, counters)", async () => {
    await addBank(t);
    await seedDay(t.db, MONDAY, new Date("2026-12-06T00:00:00.000Z"));
    for (const [index, choice] of ["B", "A", "C", "B", "A"].entries())
      await handleSubmit(
        { day: MONDAY, round: index + 1, choice },
        {
          db: t.db,
          now: new Date(`${MONDAY}T12:00:00.000Z`),
          playerId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
          ipHash: null,
          limiter: new MemoryRateLimiter(),
          limits: { playerPerMinute: 100, ipPerMinute: 100 },
        },
      );
    expect(await t.db.select().from(shares)).toHaveLength(1);
    await scheduleDay(t.db, {
      day: MONDAY,
      publish: true,
      fakeRuns: 1,
      replaceSeed: true,
    });
    expect(await t.db.select().from(shares)).toEqual([]);
    const left = await t.db.select().from(counters);
    expect(left.filter((c) => c.key.startsWith(`day:${MONDAY}:`))).toEqual([]);
    for (const c of left) expect(c.value, c.key).toBe(0);
  });

  it("has the sole boss every day, weekends too, once its runs are imported", async () => {
    await addBank(t);
    await expect(
      scheduleDay(t.db, { day: SATURDAY, publish: false }),
    ).rejects.toThrow(/pnpm eval:import/);
    await t.db.insert(models).values([
      {
        modelId: SOLE_BOSS!.modelId,
        provider: "anthropic",
        displayName: SOLE_BOSS!.displayName,
        tier: SOLE_BOSS!.tier,
      },
      // A flagship is there, but no longer gets the weekend.
      {
        modelId: "flagship-1",
        provider: "anthropic",
        displayName: "Flagship",
        tier: "flagship",
      },
    ]);
    const day = await scheduleDay(t.db, { day: SATURDAY, publish: false });
    expect(day.bossModelId).toBe("claude-haiku-5-5");
  });

  it("needs a model of the ladder tier for a real boss", async () => {
    await addBank(t);
    await expect(
      scheduleDay(t.db, { day: MONDAY, publish: true, soleBoss: null }),
    ).rejects.toThrow(/No lightweight model/);
    await expect(
      scheduleDay(t.db, { day: MONDAY, publish: true, bossModelId: "nope" }),
    ).rejects.toThrow(/Unknown model/);
  });
});

describe("setPar", () => {
  const BOSS = "real-flagship";
  const PLAYER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

  /** An unpublished day against a real boss with no results yet. */
  async function realDay() {
    await addBank(t);
    await t.db.insert(models).values({
      modelId: BOSS,
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    await scheduleDay(t.db, { day: SATURDAY, publish: false, soleBoss: null });
    return t.db
      .select({
        round: dailySetRounds.round,
        puzzleId: dailySetRounds.puzzleId,
      })
      .from(dailySetRounds)
      .orderBy(asc(dailySetRounds.round));
  }

  async function addResults(
    rounds: { round: number; puzzleId: string }[],
    correct: number[],
  ) {
    await t.db.insert(modelResults).values(
      rounds.map((r, i) => ({
        puzzleId: r.puzzleId,
        modelId: BOSS,
        runs: 3,
        correct: correct[i]!,
      })),
    );
  }

  it("refuses while any round has no results", async () => {
    const rounds = await realDay();
    await addResults(rounds.slice(0, 4), [3, 3, 3, 3]);
    await expect(setPar(t.db, SATURDAY, { publish: true })).rejects.toThrow(
      /round\(s\) 5/,
    );
  });

  it("sets the par once, publishes, and never changes it", async () => {
    const rounds = await realDay();
    // 1 + 1 + 0 + 0 + 2 × 1/3 = 2.67 → 3
    await addResults(rounds, [3, 3, 0, 0, 1]);
    expect(await setPar(t.db, SATURDAY, { publish: true })).toEqual({
      day: SATURDAY,
      par: 3,
      parSet: true,
      published: true,
      backfilled: 0,
    });
    const [set] = await t.db.select().from(dailySets);
    expect(set).toMatchObject({ botPar: 3 });
    expect(set!.publishedAt?.toISOString()).toBe("2026-12-12T00:00:00.000Z");

    // Same results: nothing to do.
    expect((await setPar(t.db, SATURDAY, { publish: true })).parSet).toBe(
      false,
    );
    // Different results later: refused, by the command and by the database.
    await t.db
      .update(modelResults)
      .set({ correct: 0 })
      .where(eq(modelResults.puzzleId, rounds[0]!.puzzleId));
    await expect(setPar(t.db, SATURDAY, { publish: false })).rejects.toThrow(
      /never changes/,
    );
    expect(await expectPgError(t.db.update(dailySets).set({ botPar: 2 }))).toBe(
      "23001",
    );
  });

  it("records results once for players who finished before the par", async () => {
    const rounds = await realDay();
    await addResults(rounds, [0, 0, 0, 0, 0]); // par 0
    await t.db.insert(players).values({ id: PLAYER });
    await t.db.insert(submissions).values(
      rounds.map((r) => ({
        playerId: PLAYER,
        puzzleDay: SATURDAY,
        round: r.round,
        choice: "A",
        isCorrect: r.round === 1,
      })),
    );
    expect((await setPar(t.db, SATURDAY, { publish: false })).backfilled).toBe(
      1,
    );
    expect((await setPar(t.db, SATURDAY, { publish: false })).backfilled).toBe(
      0,
    );
    expect(await t.db.select().from(dailyPlayerResults)).toMatchObject([
      { playerId: PLAYER, score: 1, botPar: 0, beatBoss: true },
    ]);
    const keys = Object.fromEntries(
      (await t.db.select().from(counters)).map((c) => [c.key, c.value]),
    );
    expect(keys["days:beat"]).toBe(1);
    // The backfilled result gets its share link too.
    expect(await t.db.select().from(shares)).toHaveLength(1);
  });

  it("the database refuses a published day without a par", async () => {
    await t.db.insert(models).values({
      modelId: BOSS,
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    expect(
      await expectPgError(
        t.db.insert(dailySets).values({
          puzzleDay: SATURDAY,
          gameNumber: 345,
          bossModelId: BOSS,
          publishedAt: new Date(),
        }),
      ),
    ).toBe("23514");
  });
});
