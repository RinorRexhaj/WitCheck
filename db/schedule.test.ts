import { asc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { RoundType } from "@/lib/game";
import { parseCandidate } from "@/lib/puzzles/candidate";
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
  modelResults,
  modelRuns,
  models,
  puzzles,
} from "./schema";
import { SEED_ASSETS, seedDay } from "./seed-data";
import { createTestDb, type TestDb } from "./test/pglite";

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

  it("leaves par empty without bot results and the day unpublished", async () => {
    await addBank(t);
    await t.db.insert(models).values({
      modelId: "real-flagship",
      provider: "anthropic",
      displayName: "Real",
      tier: "flagship",
    });
    const summary = await scheduleDay(t.db, { day: SATURDAY, publish: false });
    expect(summary.bossModelId).toBe("real-flagship");
    expect(summary.botPar).toBeNull();
    // A real boss's results are left as the pipeline wrote them.
    expect(await t.db.select().from(modelResults)).toEqual([]);
    const [set] = await t.db.select().from(dailySets);
    expect(set!.publishedAt).toBeNull();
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

  it("needs a model of the ladder tier for a real boss", async () => {
    await addBank(t);
    await expect(
      scheduleDay(t.db, { day: MONDAY, publish: true }),
    ).rejects.toThrow(/No lightweight model/);
    await expect(
      scheduleDay(t.db, { day: MONDAY, publish: true, bossModelId: "nope" }),
    ).rejects.toThrow(/Unknown model/);
  });
});
