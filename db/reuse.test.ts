import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { handleRuns } from "@/lib/api/runs";
import { loadArchivedDay } from "@/lib/archive";
import type { RoundType } from "@/lib/game";
import { parseCandidate } from "@/lib/puzzles/candidate";
import { addDays, parsePuzzleDay, puzzleDay, type PuzzleDay } from "@/lib/time";

import { importCandidates } from "./candidates";
import { CLASSIC_ROUNDS, REUSE_COOLDOWN_DAYS, scheduleDay } from "./schedule";
import {
  dailySetRounds,
  dailySets,
  players,
  puzzles,
  submissions,
} from "./schema";
import { SEED_ASSETS, SEED_MODEL_ID, seedDay } from "./seed-data";
import { createTestDb, expectPgError, type TestDb } from "./test/pglite";
import { listDayPlayers, setTesters } from "./testers";

const RESTRICT_VIOLATION = "23001";
const PLAYER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
/** Long over, whatever the clock says. */
const OLD = parsePuzzleDay("2026-02-01")!;
/**
 * Past the cooldown, and a multiple of 4 days later, so the same classic type
 * sits out: a day refused here is refused for reuse.
 */
const GAP = 16;
const BACK = addDays(OLD, GAP);
/** The first day the cooldown allows. */
const EARLIEST = addDays(OLD, REUSE_COOLDOWN_DAYS);

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await addPuzzles(2, "first");
});
afterEach(async () => {
  await t.close();
});

async function addPuzzles(perType: number, label: string) {
  await importCandidates(
    t.db,
    [...CLASSIC_ROUNDS, "visual" as const].flatMap((roundType: RoundType) =>
      Array.from({ length: perType }, (_, i) =>
        parseCandidate({
          // Visual puzzles of different kinds: a day never has two alike.
          id: `${roundType.replace("_", "-")}-${label}${roundType === "visual" ? i : ""}-000${i}`,
          roundType,
          prompt: `Prompt ${label} ${i}`,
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
          review: "approved",
        }),
      ),
    ),
  );
}

const schedule = (day: PuzzleDay, today?: PuzzleDay) =>
  scheduleDay(t.db, { day, publish: true, fakeRuns: 2, today });

async function answer(day: PuzzleDay, playerId = PLAYER) {
  await t.db.insert(players).values({ id: playerId }).onConflictDoNothing();
  await t.db.insert(submissions).values({
    playerId,
    puzzleDay: day,
    round: 1,
    choice: "B",
    isCorrect: false,
  });
}

/** Leaves only the puzzles already used on `day`. */
async function dropUnused() {
  await t.db.delete(puzzles).where(eq(puzzles.status, "approved"));
}

describe("scheduling after an unplayed day", () => {
  it("brings its puzzles back", async () => {
    const first = await schedule(OLD);
    await dropUnused();
    const again = await schedule(BACK);
    const slugs = (s: typeof first) => s.rounds.map((r) => r.slug).sort();
    expect(slugs(again)).toEqual(slugs(first));
    expect(again.rounds.every((r) => r.reused)).toBe(true);
  });

  it("waits for the cooldown, to the day", async () => {
    await schedule(OLD);
    await dropUnused();
    // One fresh puzzle per type: only the second visual round needs an old one.
    await addPuzzles(1, "fresh");
    await expect(schedule(addDays(EARLIEST, -1))).rejects.toThrow(/No unused/);
    const back = await schedule(EARLIEST);
    expect(back.rounds.map((r) => r.reused)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it("uses fresh puzzles first", async () => {
    await schedule(OLD);
    await addPuzzles(2, "fresh");
    const next = await schedule(BACK);
    expect(next.rounds.every((r) => !r.reused)).toBe(true);
  });

  it("never brings back a day someone answered a single round of", async () => {
    await schedule(OLD);
    await dropUnused();
    await answer(OLD);
    await expect(schedule(BACK)).rejects.toThrow(/No unused/);
  });

  it("never brings back a day that isn't over yet", async () => {
    await schedule(OLD);
    await dropUnused();
    await expect(schedule(BACK, OLD)).rejects.toThrow(/No unused/);
    await expect(schedule(BACK, addDays(OLD, 1))).resolves.toBeDefined();
  });

  it("never brings back a retired puzzle or a seed placeholder", async () => {
    await schedule(OLD);
    await dropUnused();
    await t.db.update(puzzles).set({ status: "retired" });
    await seedDay(t.db, addDays(OLD, -1));
    await expect(schedule(BACK)).rejects.toThrow(/No unused/);
  });

  it("spends a reused puzzle once its second day is played", async () => {
    await schedule(OLD);
    await dropUnused();
    const second = await schedule(BACK);
    await answer(BACK);
    const after = addDays(BACK, GAP);
    await expect(schedule(after)).rejects.toThrow(/No unused/);
    // Only the day that was played reaches the archive.
    expect(
      await loadArchivedDay(t.db, second.gameNumber, after),
    ).not.toBeNull();
    expect(await loadArchivedDay(t.db, 31, after)).toBeNull();
  });
});

describe("the database", () => {
  async function reuse(from: PuzzleDay, on: PuzzleDay) {
    const [round] = await t.db
      .select()
      .from(dailySetRounds)
      .where(
        and(eq(dailySetRounds.puzzleDay, from), eq(dailySetRounds.round, 1)),
      );
    await t.db.insert(dailySets).values({
      puzzleDay: on,
      gameNumber: 9999,
      bossModelId: SEED_MODEL_ID,
    });
    return t.db
      .insert(dailySetRounds)
      .values({ puzzleDay: on, round: 1, puzzleId: round!.puzzleId });
  }

  it("accepts reuse after an unplayed day", async () => {
    await seedDay(t.db, OLD);
    await expect(reuse(OLD, EARLIEST)).resolves.toBeDefined();
  });

  it("refuses it inside the cooldown", async () => {
    await seedDay(t.db, OLD);
    expect(await expectPgError(reuse(OLD, addDays(EARLIEST, -1)))).toBe(
      RESTRICT_VIOLATION,
    );
  });

  it("refuses it after a played day", async () => {
    await seedDay(t.db, OLD, new Date(), true);
    expect(await expectPgError(reuse(OLD, BACK))).toBe(RESTRICT_VIOLATION);
  });

  it("refuses it while the other day is today or later", async () => {
    const today = puzzleDay();
    await seedDay(t.db, today);
    expect(
      await expectPgError(reuse(today, addDays(today, REUSE_COOLDOWN_DAYS))),
    ).toBe(RESTRICT_VIOLATION);
  });

  it("refuses the same puzzle twice on one day", async () => {
    await seedDay(t.db, OLD);
    const [first, second] = await t.db
      .select()
      .from(dailySetRounds)
      .where(eq(dailySetRounds.puzzleDay, OLD))
      .orderBy(dailySetRounds.round);
    const code = await expectPgError(
      t.db
        .update(dailySetRounds)
        .set({ puzzleId: first!.puzzleId })
        .where(
          and(
            eq(dailySetRounds.puzzleDay, OLD),
            eq(dailySetRounds.round, second!.round),
          ),
        ),
    );
    expect(code).toBe(RESTRICT_VIOLATION);
  });
});

describe("testers", () => {
  const during = new Date(`${OLD}T18:00:00.000Z`);

  it("don't use up a day when marked before it ends", async () => {
    await schedule(OLD);
    await dropUnused();
    await answer(OLD);
    expect(
      await setTesters(t.db, [PLAYER, OTHER], { tester: true, now: during }),
    ).toEqual({ changed: [PLAYER], unknown: [OTHER] });
    await expect(schedule(BACK)).resolves.toBeDefined();
  });

  it("still count when marked after it ended, or when someone else played", async () => {
    await schedule(OLD);
    await dropUnused();
    await answer(OLD);
    await setTesters(t.db, [PLAYER], { tester: true, now: new Date() });
    await expect(schedule(BACK)).rejects.toThrow(/No unused/);

    await setTesters(t.db, [PLAYER], { tester: false });
    await setTesters(t.db, [PLAYER], { tester: true, now: during });
    await answer(OLD, OTHER);
    await expect(schedule(BACK)).rejects.toThrow(/No unused/);
  });

  it("keep their first mark, and are listed with the day's players", async () => {
    await schedule(OLD);
    await answer(OLD);
    await setTesters(t.db, [PLAYER], { tester: true, now: during });
    const again = await setTesters(t.db, [PLAYER], { tester: true });
    expect(again.changed).toEqual([]);
    expect(await listDayPlayers(t.db, OLD)).toMatchObject([
      { id: PLAYER, answered: 1, testerAt: during },
    ]);
  });

  it("see the latest day's boss in the raw runs of a reused puzzle", async () => {
    await schedule(OLD); // Sunday: flagship
    await dropUnused();
    await answer(OLD);
    await setTesters(t.db, [PLAYER], { tester: true, now: during });
    const later = BACK; // Tuesday: lightweight
    await schedule(later);
    const [round] = await t.db
      .select()
      .from(dailySetRounds)
      .where(
        and(eq(dailySetRounds.puzzleDay, OLD), eq(dailySetRounds.round, 1)),
      );
    const [reused] = await t.db
      .select()
      .from(dailySetRounds)
      .where(
        and(
          eq(dailySetRounds.puzzleDay, later),
          eq(dailySetRounds.puzzleId, round!.puzzleId),
        ),
      );
    await t.db.insert(submissions).values({
      playerId: PLAYER,
      puzzleDay: later,
      round: reused!.round,
      choice: "A",
      isCorrect: true,
    });
    const result = await handleRuns(
      { puzzle: round!.puzzleId },
      { db: t.db, playerId: PLAYER },
    );
    expect(result.status).toBe(200);
    expect(JSON.stringify(result.body)).toContain("fake-lightweight");
  });
});
