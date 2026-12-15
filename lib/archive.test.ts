import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  dailyPlayerResults,
  dailySetRounds,
  dailySets,
  modelRuns,
  players,
  submissions,
} from "@/db/schema";
import { seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { handleSubmit } from "@/lib/api/submit";
import { MIN_PUBLIC_COUNT } from "@/lib/game";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { addDays, parsePuzzleDay, puzzleDay } from "@/lib/time";

import {
  loadArchivedDay,
  loadArchiveIndex,
  loadArchiveSitemap,
} from "./archive";

const YESTERDAY = parsePuzzleDay("2026-12-10")!;
const TODAY = parsePuzzleDay("2026-12-11")!;
const PLAYERS = Array.from(
  { length: MIN_PUBLIC_COUNT + 1 },
  (_, i) => `${String(i + 1).repeat(8)}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`,
);

let t: TestDb;
let yesterday: number;
let today: number;
beforeEach(async () => {
  t = await createTestDb();
  yesterday = (
    await seedDay(t.db, YESTERDAY, new Date("2026-12-09T00:00:00.000Z"), true)
  ).gameNumber;
  today = (
    await seedDay(t.db, TODAY, new Date("2026-12-10T00:00:00.000Z"), true)
  ).gameNumber;
});
afterEach(async () => {
  await t.close();
});

/** A full day for one player (seed answers B, A, C, B, A: all right). */
async function play(playerId: string, day: string) {
  for (const [index, choice] of ["B", "A", "C", "B", "A"].entries())
    await handleSubmit(
      { day, round: index + 1, choice },
      {
        db: t.db,
        now: new Date(`${day}T12:00:00.000Z`),
        playerId,
        ipHash: null,
        limiter: new MemoryRateLimiter(),
        limits: { playerPerMinute: 100, ipPerMinute: 100 },
      },
    );
}

describe("the day boundary", () => {
  it("never shows today, even at 23:59:59 UTC, and shows it from 00:00", async () => {
    const lastSecond = puzzleDay(new Date(`${TODAY}T23:59:59.999Z`));
    expect(await loadArchivedDay(t.db, today, lastSecond)).toBeNull();
    const nextDay = puzzleDay(new Date(`${addDays(TODAY, 1)}T00:00:00.000Z`));
    expect((await loadArchivedDay(t.db, today, nextDay))?.day).toBe(TODAY);
  });

  it("never shows a future or unpublished day, or an unknown number", async () => {
    expect(await loadArchivedDay(t.db, today, YESTERDAY)).toBeNull();
    await t.db
      .update(dailySets)
      // A published day must have a par (migration 0007), so unpublished
      // also covers "no par".
      .set({ publishedAt: null })
      .where(eq(dailySets.puzzleDay, YESTERDAY));
    expect(await loadArchivedDay(t.db, yesterday, TODAY)).toBeNull();
    expect(await loadArchivedDay(t.db, 9999, TODAY)).toBeNull();
    expect(await loadArchivedDay(t.db, -1, TODAY)).toBeNull();
  });

  it("lists only finished days, newest first", async () => {
    expect(
      (await loadArchiveIndex(t.db, TODAY)).map((d) => d.gameNumber),
    ).toEqual([yesterday]);
    expect(
      (await loadArchiveIndex(t.db, addDays(TODAY, 1))).map((d) => d.day),
    ).toEqual([TODAY, YESTERDAY]);
  });
});

describe("a day nobody played", () => {
  const AFTER = addDays(TODAY, 1);

  it("appears nowhere in the archive", async () => {
    await t.db.delete(submissions).where(eq(submissions.puzzleDay, YESTERDAY));
    expect(await loadArchivedDay(t.db, yesterday, AFTER)).toBeNull();
    expect((await loadArchiveIndex(t.db, AFTER)).map((d) => d.day)).toEqual([
      TODAY,
    ]);
    expect(
      (await loadArchiveSitemap(t.db, AFTER)).map((d) => d.gameNumber),
    ).not.toContain(yesterday);
    expect((await loadArchivedDay(t.db, today, AFTER))!.previous).toBeNull();
  });

  it("is played once anyone submits a single answer", async () => {
    await t.db.delete(submissions).where(eq(submissions.puzzleDay, YESTERDAY));
    await t.db.insert(players).values({ id: PLAYERS[0]! });
    await t.db.insert(submissions).values({
      playerId: PLAYERS[0]!,
      puzzleDay: YESTERDAY,
      round: 3,
      choice: "A",
      isCorrect: false,
    });
    expect(await loadArchivedDay(t.db, yesterday, TODAY)).not.toBeNull();
  });

  it("ignores a tester marked before the day ended, not one marked after", async () => {
    const end = new Date(`${TODAY}T00:00:00.000Z`);
    await t.db.update(players).set({ testerAt: new Date(end.getTime() - 1) });
    expect(await loadArchivedDay(t.db, yesterday, TODAY)).toBeNull();
    await t.db.update(players).set({ testerAt: end });
    expect(await loadArchivedDay(t.db, yesterday, TODAY)).not.toBeNull();
  });
});

it("never shows a played day whose puzzle is on today's set or a later one", async () => {
  // Can't happen through the scheduler (trigger in 0015): the safety net.
  await t.client.exec("alter table daily_set_rounds disable trigger user");
  const [old] = await t.db
    .select()
    .from(dailySetRounds)
    .where(eq(dailySetRounds.puzzleDay, YESTERDAY))
    .limit(1);
  const later = addDays(TODAY, 20);
  await t.db.insert(dailySets).values({
    puzzleDay: later,
    gameNumber: 5000,
    bossModelId: "fake-boss-model",
  });
  await t.db
    .insert(dailySetRounds)
    .values({ puzzleDay: later, round: 1, puzzleId: old!.puzzleId });
  expect(await loadArchivedDay(t.db, yesterday, later)).toBeNull();
  expect(
    await loadArchivedDay(t.db, yesterday, addDays(later, 1)),
  ).not.toBeNull();
});

describe("a finished day", () => {
  it("shows the answers, the boss's raw replies and links to its neighbours", async () => {
    const day = (await loadArchivedDay(t.db, yesterday, addDays(TODAY, 1)))!;
    expect(day.rounds.map((r) => r.correctAnswer)).toEqual([
      "B",
      "A",
      "C",
      "B",
      "A",
    ]);
    const stored = await t.db.select().from(modelRuns);
    const shown = day.rounds.flatMap((r) =>
      r.runs.map((run) => run.rawResponse),
    );
    expect(shown.length).toBeGreaterThan(0);
    for (const raw of shown)
      expect(stored.some((s) => s.rawResponse === raw)).toBe(true);
    expect(day.previous).toBeNull();
    expect(day.next).toBe(today);
  });

  it("counts people from counted games only, hidden below the public minimum", async () => {
    for (const player of PLAYERS.slice(0, MIN_PUBLIC_COUNT - 1))
      await play(player, YESTERDAY);
    let day = (await loadArchivedDay(t.db, yesterday, TODAY))!;
    expect(day.humans).toBeNull();
    expect(day.rounds[0]!.humans).toBeNull();

    // One more counted game reaches the minimum; an uncounted one doesn't add.
    await play(PLAYERS[MIN_PUBLIC_COUNT - 1]!, YESTERDAY);
    await play(PLAYERS[MIN_PUBLIC_COUNT]!, YESTERDAY);
    await t.db
      .update(dailyPlayerResults)
      .set({ counted: false })
      .where(eq(dailyPlayerResults.playerId, PLAYERS[MIN_PUBLIC_COUNT]!));
    day = (await loadArchivedDay(t.db, yesterday, TODAY))!;
    expect(day.rounds[0]!.humans).toEqual({
      correct: MIN_PUBLIC_COUNT,
      total: MIN_PUBLIC_COUNT,
    });
    expect(day.humans).toEqual({ beat: MIN_PUBLIC_COUNT, lost: 0 });
  });

  it("carries no player data", async () => {
    for (const player of PLAYERS) await play(player, YESTERDAY);
    const json = JSON.stringify(await loadArchivedDay(t.db, yesterday, TODAY));
    for (const player of PLAYERS) expect(json).not.toContain(player);
    expect(json).not.toMatch(/playerId|player_id|shareId|choice/);
  });
});
