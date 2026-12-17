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
  dayRoundTypes,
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
import { loadRotationPuzzles } from "./rotation";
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
        // Visual puzzles of different kinds: a day never has two alike.
        id: `${prefix}${roundType === "visual" ? `-kind${i}` : ""}-test-${review}-${String(i).padStart(4, "0")}`,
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
  await addPuzzles(t, "visual", perType + 1);
}

/** Real results for every visual puzzle: right in `correct` of 3 runs. */
async function tryVisuals(t: TestDb, modelId: string, correct = 0) {
  const visual = await t.db
    .select({ puzzleId: puzzles.id })
    .from(puzzles)
    .where(eq(puzzles.roundType, "visual"));
  const row = { modelId, runs: 3, correct };
  await t.db
    .insert(modelResults)
    .values(visual.map((v) => ({ ...v, ...row })))
    .onConflictDoUpdate({
      target: [modelResults.puzzleId, modelResults.modelId],
      set: row,
    });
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

  it("has three classic types taking turns, then two visual puzzles", () => {
    expect([0, 1, 2, 3].map((n) => dayRoundTypes(n).slice(0, 3))).toEqual([
      ["altered_classic", "shell_game", "grid_rule"],
      ["physics", "shell_game", "grid_rule"],
      ["physics", "altered_classic", "grid_rule"],
      ["physics", "altered_classic", "shell_game"],
    ]);
    for (const n of [0, 1, 2, 3, 340])
      expect(dayRoundTypes(n).slice(3)).toEqual(["visual", "visual"]);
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
    expect(summary.rounds.map((r) => r.roundType)).toEqual(dayRoundTypes(340));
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
    await addBank(t, 3); // 4 visual puzzles: two days' worth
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
    // A real tester saw every physics puzzle but the third, which only an
    // excluded test session saw.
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
      { sessionId: tester!.id, position: 3, puzzleId: physics[3]!.id },
      { sessionId: test!.id, position: 1, puzzleId: physics[2]!.id },
    ]);
    const day = await scheduleDay(t.db, {
      day: parsePuzzleDay("2026-12-08")!, // Physics sits out on the Monday.
      publish: false,
      fakeRuns: 1,
    });
    const slugs = day.rounds.map((r) => r.slug);
    expect(slugs).toContain(physics[2]!.slug);
  });

  it("leaves par empty without bot results and the day unpublished", async () => {
    await addBank(t);
    await t.db.insert(models).values({
      modelId: "real-flagship",
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    await tryVisuals(t, "real-flagship");
    const before = await t.db.select().from(modelResults);
    const summary = await scheduleDay(t.db, {
      day: SATURDAY,
      publish: false,
      soleBoss: null,
    });
    expect(summary.bossModelId).toBe("real-flagship");
    expect(summary.botPar).toBeNull();
    // A real boss's results are left as the pipeline wrote them.
    expect(await t.db.select().from(modelResults)).toEqual(before);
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
    await tryVisuals(t, "real-flagship");
    await expect(
      scheduleDay(t.db, { day: SATURDAY, publish: true, soleBoss: null }),
    ).rejects.toThrow(/Not publishing.*daily:set-par/);
    expect(await t.db.select().from(dailySets)).toEqual([]);
  });

  it("only takes visual puzzles the boss finds hard, two different kinds", async () => {
    const BOSS = "real-flagship";
    const day = () =>
      scheduleDay(t.db, { day: SATURDAY, publish: false, bossModelId: BOSS });
    await addBank(t);
    await t.db.insert(models).values({
      modelId: BOSS,
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    // Never tried, then right in 2 of 3: not hard.
    await expect(day()).rejects.toThrow(/No unused approved visual puzzle/);
    await tryVisuals(t, BOSS, 2);
    await expect(day()).rejects.toThrow(/No unused approved visual puzzle/);
    await tryVisuals(t, BOSS, 1);
    // Hard, but all of one kind.
    const visual = await t.db
      .select({ id: puzzles.id, slug: puzzles.slug })
      .from(puzzles)
      .where(eq(puzzles.roundType, "visual"));
    for (const [i, v] of visual.entries())
      await t.db
        .update(puzzles)
        .set({ slug: `visual-same-000${i}` })
        .where(eq(puzzles.id, v.id));
    await expect(day()).rejects.toThrow(/another kind/);
    for (const v of visual)
      await t.db
        .update(puzzles)
        .set({ slug: v.slug })
        .where(eq(puzzles.id, v.id));
    expect((await day()).rounds.slice(3).map((r) => r.roundType)).toEqual([
      "visual",
      "visual",
    ]);
  });

  it("offers a plan only puzzles that can still be scheduled", async () => {
    const BOSS = "real-flagship";
    await addBank(t, 2);
    await t.db.insert(models).values({
      modelId: BOSS,
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    const all = await t.db
      .select({ id: puzzles.id, slug: puzzles.slug })
      .from(puzzles)
      .orderBy(asc(puzzles.slug));
    // The last one was never run.
    await t.db.insert(modelResults).values(
      all.slice(0, -1).map((p) => ({
        puzzleId: p.id,
        modelId: BOSS,
        runs: 10,
        correct: 4,
        unparseable: 1,
      })),
    );
    const [used, seen, draft] = all;
    await t.db
      .update(puzzles)
      .set({ status: "published" })
      .where(eq(puzzles.id, used!.id));
    await t.db
      .update(puzzles)
      .set({ status: "draft" })
      .where(eq(puzzles.id, draft!.id));
    const [tester] = await t.db
      .insert(pilotSessions)
      .values({})
      .returning({ id: pilotSessions.id });
    await t.db
      .insert(pilotSessionPuzzles)
      .values({ sessionId: tester!.id, position: 1, puzzleId: seen!.id });

    const free = await loadRotationPuzzles(t.db, BOSS);
    expect(free.map((p) => p.slug)).toEqual(
      all.slice(2, -1).map((p) => p.slug),
    );
    expect(free[0]).toMatchObject({ correct: 4, graded: 9 });
    expect(await loadRotationPuzzles(t.db, BOSS, true)).toHaveLength(
      all.length - 1,
    );
  });

  it("uses a planned day's puzzles, in order, with an easier round 4", async () => {
    const BOSS = "real-flagship";
    await addBank(t);
    await t.db.insert(models).values({
      modelId: BOSS,
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    const all = await t.db
      .select({ id: puzzles.id, slug: puzzles.slug, type: puzzles.roundType })
      .from(puzzles)
      .orderBy(asc(puzzles.slug));
    const visual = all.filter((p) => p.type === "visual");
    const [easy, hard] = [visual[0]!, visual[1]!];
    await t.db.insert(modelResults).values(
      all.map((p) => ({
        puzzleId: p.id,
        modelId: BOSS,
        runs: 10,
        correct: p.id === hard.id ? 2 : 10,
      })),
    );
    const classics = ["shell_game", "physics", "grid_rule"].map((type) =>
      all.find((p) => p.type === type)!,
    );
    const slugs = [...classics, easy, hard].map((p) => p.slug!);
    const day = (planned: string[]) =>
      scheduleDay(t.db, {
        day: SATURDAY,
        publish: true,
        bossModelId: BOSS,
        slugs: planned,
      });
    // The last round has to be a hard one.
    await expect(
      day([...slugs.slice(0, 3), slugs[4]!, slugs[3]!]),
    ).rejects.toThrow(/right in at most half/);
    await expect(day(["nope", ...slugs.slice(1)])).rejects.toThrow(
      /not in the database/,
    );
    const summary = await day(slugs);
    expect(summary.rounds.map((r) => r.slug)).toEqual(slugs);
    // 3 + 1 + 2 x 0.2 = 4.4
    expect(summary.botPar).toBe(4);
  });

  it("always has a par that can be beaten, even at the limit", async () => {
    await addBank(t);
    await t.db.insert(models).values({
      modelId: "real-flagship",
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    const all = await t.db
      .select({ puzzleId: puzzles.id, roundType: puzzles.roundType })
      .from(puzzles);
    // The classic rounds always right, the visual ones exactly half the time.
    await t.db.insert(modelResults).values(
      all.map(({ puzzleId, roundType }) => ({
        puzzleId,
        modelId: "real-flagship",
        runs: 10,
        correct: roundType === "visual" ? 5 : 10,
      })),
    );
    const { botPar: par } = await scheduleDay(t.db, {
      day: SATURDAY,
      publish: true,
      bossModelId: "real-flagship",
    });
    // 3 + 0.5 + 2 x 0.5 = 4.5, rounded half-down.
    expect(par).toBe(4);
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
    await tryVisuals(t, SOLE_BOSS!.modelId);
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
    await tryVisuals(t, BOSS);
    await scheduleDay(t.db, { day: SATURDAY, publish: false, soleBoss: null });
    await t.db.delete(modelResults);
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

  it("refuses a par nobody could beat, and saves nothing", async () => {
    const rounds = await realDay();
    await addResults(rounds, [3, 3, 3, 3, 3]);
    await expect(setPar(t.db, SATURDAY, { publish: true })).rejects.toThrow(
      /nobody could win/,
    );
    const [set] = await t.db.select().from(dailySets);
    expect(set).toMatchObject({ botPar: null, publishedAt: null });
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
