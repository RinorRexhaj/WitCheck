import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadPlayerRecord } from "./results";
import { SEED_MODEL_ID, seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { handleSubmit } from "@/lib/api/submit";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { parsePuzzleDay, type PuzzleDay } from "@/lib/time";

import {
  betterThan,
  loadAllTimeBosses,
  loadWeeklyRank,
  weekStart,
} from "./roster";

const day = (s: string) => parsePuzzleDay(s)!;

describe("weekStart", () => {
  it("is the Monday of the UTC week", () => {
    expect(weekStart(day("2026-12-07"))).toBe("2026-12-07"); // Monday
    expect(weekStart(day("2026-12-13"))).toBe("2026-12-07"); // Sunday
    expect(weekStart(day("2026-12-14"))).toBe("2026-12-14");
    expect(weekStart(day("2027-01-01"))).toBe("2026-12-28"); // across a year
  });
});

describe("betterThan", () => {
  it("counts other players with strictly fewer bosses slain", () => {
    expect(betterThan(3, [3, 2, 1, 0, 0])).toBe(100);
    expect(betterThan(0, [3, 2, 1, 0, 0])).toBe(0);
    expect(betterThan(1, [3, 2, 1, 1, 0])).toBe(25); // ties don't count
  });

  it("gives no percentage below five players", () => {
    expect(betterThan(3, [3, 2, 1, 0])).toBeNull();
  });
});

describe("loaders", () => {
  let t: TestDb;
  const MON = day("2026-12-07");
  const SUN = day("2026-12-06"); // the week before
  const NOW = new Date("2026-12-07T12:00:00.000Z");
  const P = (n: number) =>
    `${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`;

  beforeEach(async () => {
    t = await createTestDb();
    await seedDay(t.db, SUN, new Date("2026-12-05T00:00:00.000Z"));
    await seedDay(t.db, MON, new Date("2026-12-06T00:00:00.000Z"));
  });
  afterEach(async () => {
    await t.close();
  });

  async function play(playerId: string, d: PuzzleDay, win: boolean) {
    // Seed answers B, A, C, B, A; par 2.
    const choices = win ? ["B", "A", "C", "B", "A"] : ["A", "B", "A", "A", "B"];
    for (const [index, choice] of choices.entries())
      await handleSubmit(
        { day: d, round: index + 1, choice },
        {
          db: t.db,
          now: new Date(`${d}T12:00:00.000Z`),
          playerId,
          ipHash: null,
          limiter: new MemoryRateLimiter(),
          limits: { playerPerMinute: 100, ipPerMinute: 100 },
        },
      );
  }

  it("give humanity's win rate per boss", async () => {
    expect(await loadAllTimeBosses(t.db, MON, NOW)).toEqual([
      {
        modelId: SEED_MODEL_ID,
        displayName: "[FAKE BOSS]",
        tier: "flagship",
        days: 2,
        games: 0,
        beat: 0,
        lost: 0,
        humanityWinRate: null,
        lastMet: MON,
      },
    ]);
    await play(P(1), MON, true);
    await play(P(2), MON, false);
    await play(P(3), SUN, true);
    expect(await loadAllTimeBosses(t.db, MON, NOW)).toMatchObject([
      { days: 2, games: 3, beat: 2, lost: 1, humanityWinRate: 2 / 3 },
    ]);
  });

  /** As lib/me.ts does: the player's own days come from their record. */
  const weekly = (player: string) =>
    loadWeeklyRank(
      t.db,
      player,
      MON,
      loadPlayerRecord(t.db, player, MON).then((r) => r?.finished ?? []),
    );

  it("rank this week only, with no percentage under five players", async () => {
    await play(P(1), SUN, true); // last week: not counted
    await play(P(1), MON, true);
    await play(P(2), MON, false);
    const few = await weekly(P(1));
    expect(few).toMatchObject({
      weekStart: MON,
      slain: 1,
      players: 2,
      betterThan: null,
    });
    expect(few.days.map((d) => d.slain)).toEqual([
      true,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(few.days[6]!.day).toBe("2026-12-13");
    for (const n of [3, 4, 5]) await play(P(n), MON, false);
    expect(await weekly(P(1))).toMatchObject({
      slain: 1,
      players: 5,
      betterThan: 100,
    });
    expect(await weekly(P(6))).toMatchObject({
      slain: null,
      betterThan: null,
    });
    // Ties are not "better than": P(2) lost like P(3) to P(5).
    expect(await weekly(P(2))).toMatchObject({
      slain: 0,
      players: 5,
      betterThan: 0,
    });
  });
});
