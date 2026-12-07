import { asc, count, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parsePuzzleDay } from "@/lib/time";

import {
  dailySetRounds,
  dailySets,
  modelResults,
  modelRuns,
  models,
  puzzles,
} from "./schema";
import {
  SEED_BOT_PAR,
  SEED_MODEL_ID,
  SEED_RAW_RESPONSE_SENTINEL,
  SEED_RUNS_PER_PUZZLE,
  SEED_SOURCE_NOTE,
  assertSeedAllowed,
  seedDay,
} from "./seed-data";
import { createTestDb, type TestDb } from "./test/pglite";

const DAY = parsePuzzleDay("2026-12-07")!;
const NEXT_DAY = parsePuzzleDay("2026-12-08")!;

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
});

afterEach(async () => {
  await t.close();
});

async function counts() {
  const [p] = await t.db.select({ n: count() }).from(puzzles);
  const [s] = await t.db.select({ n: count() }).from(dailySets);
  const [r] = await t.db.select({ n: count() }).from(dailySetRounds);
  const [m] = await t.db.select({ n: count() }).from(modelRuns);
  const [a] = await t.db.select({ n: count() }).from(modelResults);
  return { puzzles: p?.n, sets: s?.n, rounds: r?.n, runs: m?.n, results: a?.n };
}

describe("seedDay", () => {
  it("creates one daily set with five rounds, fake runs and aggregates", async () => {
    const summary = await seedDay(t.db, DAY);
    expect(summary).toEqual({
      day: DAY,
      gameNumber: 340,
      puzzles: 5,
      runs: 15,
    });
    expect(await counts()).toEqual({
      puzzles: 5,
      sets: 1,
      rounds: 5,
      runs: 15,
      results: 5,
    });

    const rounds = await t.db
      .select({ round: dailySetRounds.round, roundType: puzzles.roundType })
      .from(dailySetRounds)
      .innerJoin(puzzles, eq(puzzles.id, dailySetRounds.puzzleId))
      .orderBy(asc(dailySetRounds.round));
    expect(rounds).toEqual([
      { round: 1, roundType: "physics" },
      { round: 2, roundType: "altered_classic" },
      { round: 3, roundType: "shell_game" },
      { round: 4, roundType: "grid_rule" },
      { round: 5, roundType: "predict_bot" },
    ]);
  });

  it("stores a par that matches the fake model results", async () => {
    await seedDay(t.db, DAY);
    const [set] = await t.db.select().from(dailySets);
    const results = await t.db.select().from(modelResults);
    const botWins = results.filter((r) => r.correct / r.runs >= 0.5).length;
    expect(set?.botPar).toBe(SEED_BOT_PAR);
    expect(botWins).toBe(SEED_BOT_PAR);
    for (const result of results) {
      expect(result.runs).toBe(SEED_RUNS_PER_PUZZLE);
      expect(result.modalWrongAnswer === null).toBe(
        result.correct === result.runs,
      );
    }
  });

  it("marks every row as fake", async () => {
    await seedDay(t.db, DAY);
    const [model] = await t.db.select().from(models);
    expect(model).toMatchObject({
      modelId: SEED_MODEL_ID,
      displayName: "[FAKE BOSS]",
    });
    for (const puzzle of await t.db.select().from(puzzles)) {
      expect(puzzle.sourceNote).toBe(SEED_SOURCE_NOTE);
      expect(puzzle.prompt.startsWith("[PLACEHOLDER]")).toBe(true);
    }
    for (const run of await t.db.select().from(modelRuns)) {
      expect(run.rawResponse.startsWith(SEED_RAW_RESPONSE_SENTINEL)).toBe(true);
    }
  });

  it("is idempotent for the same day", async () => {
    await seedDay(t.db, DAY);
    const before = await counts();
    await seedDay(t.db, DAY);
    expect(await counts()).toEqual(before);
  });

  it("can seed the next day as well", async () => {
    await seedDay(t.db, DAY);
    const next = await seedDay(t.db, NEXT_DAY);
    expect(next.gameNumber).toBe(341);
    expect(await counts()).toEqual({
      puzzles: 10,
      sets: 2,
      rounds: 10,
      runs: 30,
      results: 10,
    });
  });

  it("refuses to seed over a real daily set", async () => {
    await t.db.insert(models).values({
      modelId: "real-model",
      provider: "p",
      displayName: "Real",
      tier: "balanced",
    });
    await t.db
      .insert(dailySets)
      .values({ puzzleDay: DAY, gameNumber: 1, bossModelId: "real-model" });
    await expect(seedDay(t.db, DAY)).rejects.toThrow(/real daily set/);
    const [p] = await t.db.select({ n: count() }).from(puzzles);
    expect(p?.n).toBe(0);
  });

  it("refuses days before the game-number epoch", async () => {
    await expect(
      seedDay(t.db, parsePuzzleDay("2025-12-31")!),
    ).rejects.toThrow();
  });
});

describe("assertSeedAllowed", () => {
  it.each([
    [{ DATABASE_ENV: "development" }],
    [{ DATABASE_ENV: "test", NODE_ENV: "test" }],
  ])("allows %j", (env) => {
    expect(() => assertSeedAllowed(env)).not.toThrow();
  });

  it.each([
    [{}],
    [{ DATABASE_ENV: "production" }],
    [{ DATABASE_ENV: "staging" }],
    [{ DATABASE_ENV: "development", NODE_ENV: "production" }],
  ])("refuses %j", (env) => {
    expect(() => assertSeedAllowed(env)).toThrow(/Refusing to seed/);
  });
});
