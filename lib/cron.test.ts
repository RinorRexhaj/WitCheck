import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { dailyCountedIps, dailySets, rateLimits } from "@/db/schema";
import { seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { PRUNE_BATCH } from "@/lib/rate-limit/postgres";
import { parsePuzzleDay } from "@/lib/time";

import { cronAuthorized, runDailyJobs } from "./cron";

const TODAY = parsePuzzleDay("2026-12-10")!;
const TOMORROW = parsePuzzleDay("2026-12-11")!;
const NOW = new Date("2026-12-10T18:00:00.000Z");
const HOUR = 60 * 60 * 1000;

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

describe("cronAuthorized", () => {
  const SECRET = "s".repeat(40);
  it("needs the exact bearer secret", () => {
    expect(cronAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(cronAuthorized(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(cronAuthorized(SECRET, SECRET)).toBe(false);
    expect(cronAuthorized(null, SECRET)).toBe(false);
  });

  it("is off without a configured secret", () => {
    expect(cronAuthorized("Bearer ", undefined)).toBe(false);
    expect(cronAuthorized("Bearer ", "")).toBe(false);
  });
});

describe("runDailyJobs", () => {
  it("prunes every expired rate-limit window, beyond one batch", async () => {
    const expired = new Date(NOW.getTime() - 3 * HOUR);
    const live = new Date(NOW.getTime() + HOUR);
    const rows = Array.from({ length: PRUNE_BATCH + 20 }, (_, i) => ({
      key: `submit:ip:old-${i}`,
      count: 1,
      resetAt: expired,
    }));
    await t.db.insert(rateLimits).values(rows);
    await t.db
      .insert(rateLimits)
      .values({ key: "submit:ip:live", count: 1, resetAt: live });

    const report = await runDailyJobs(t.db, NOW);
    expect(report.prunedRateLimits).toBe(PRUNE_BATCH + 20);
    const left = await t.db.select().from(rateLimits);
    expect(left.map((r) => r.key)).toEqual(["submit:ip:live"]);
  });

  it("keeps per-IP counting rows for today and yesterday only", async () => {
    await t.db
      .insert(dailyCountedIps)
      .values(
        ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"].map(
          (puzzleDay) => ({ puzzleDay, ipKey: "k", games: 1 }),
        ),
      );
    const report = await runDailyJobs(t.db, NOW);
    expect(report.prunedCountedIps).toBe(2);
    const left = await t.db.select().from(dailyCountedIps);
    expect(left.map((r) => r.puzzleDay).sort()).toEqual([
      "2026-12-09",
      "2026-12-10",
    ]);
  });

  it("is not ok when tomorrow has no day", async () => {
    await seedDay(t.db, TODAY, new Date("2026-12-09T00:00:00.000Z"));
    const report = await runDailyJobs(t.db, NOW);
    expect(report).toMatchObject({
      ok: false,
      tomorrow: { day: TOMORROW, ready: false, gameNumber: null },
    });
  });

  it("is not ok when tomorrow is scheduled but unpublished, or published after the reset", async () => {
    await seedDay(t.db, TOMORROW, new Date("2026-12-09T00:00:00.000Z"));
    await t.db
      .update(dailySets)
      .set({ publishedAt: null })
      .where(eq(dailySets.puzzleDay, TOMORROW));
    expect((await runDailyJobs(t.db, NOW)).ok).toBe(false);
    await t.db
      .update(dailySets)
      .set({ publishedAt: new Date("2026-12-11T06:00:00.000Z") })
      .where(eq(dailySets.puzzleDay, TOMORROW));
    expect((await runDailyJobs(t.db, NOW)).ok).toBe(false);
  });

  it("is ok when tomorrow is published with a par", async () => {
    const seeded = await seedDay(
      t.db,
      TOMORROW,
      new Date("2026-12-09T00:00:00.000Z"),
    );
    expect(await runDailyJobs(t.db, NOW)).toMatchObject({
      ok: true,
      tomorrow: { day: TOMORROW, ready: true, gameNumber: seeded.gameNumber },
    });
  });
});
