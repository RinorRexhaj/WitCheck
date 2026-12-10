import "server-only";

import { timingSafeEqual } from "node:crypto";

import { and, eq, isNotNull, lt, lte, sql } from "drizzle-orm";

import { dailyCountedIps, dailySets } from "@/db/schema";
import type { Database } from "@/db/types";
import { PRUNE_BATCH, PostgresRateLimiter } from "@/lib/rate-limit/postgres";
import { addDays, puzzleDay, startOfPuzzleDay } from "@/lib/time";

/** At most this many prune batches per run (each one statement, well under the 5 s limit). */
const MAX_PRUNE_BATCHES = 200;

export type DailyJobReport = {
  /** True when tomorrow is ready; false makes the route answer 500. */
  ok: boolean;
  prunedRateLimits: number;
  prunedCountedIps: number;
  tomorrow: { day: string; gameNumber: number | null; ready: boolean };
};

/**
 * Whether a request carries `Authorization: Bearer <secret>`. Constant-time,
 * and always false without a configured secret (the route is then off).
 */
export function cronAuthorized(
  header: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * The once-a-day jobs (`/api/cron/daily`, run by .github/workflows/daily.yml):
 * - prune every expired rate-limit window, so hashed IPs live at most about a
 *   day however quiet the site is (security review L2);
 * - prune per-IP counting rows older than yesterday;
 * - check that tomorrow (UTC) has a published day with a par, ready at the
 *   reset (ROADMAP M4). If not, the report says so and `ok` is false.
 */
export async function runDailyJobs(
  db: Database,
  now: Date = new Date(),
): Promise<DailyJobReport> {
  const limiter = new PostgresRateLimiter(db, 0);
  let prunedRateLimits = 0;
  for (let batch = 0; batch < MAX_PRUNE_BATCHES; batch++) {
    const deleted = await limiter.prune(now.getTime());
    prunedRateLimits += deleted;
    if (deleted < PRUNE_BATCH) break;
  }

  const today = puzzleDay(now);
  const counted = await db
    .delete(dailyCountedIps)
    .where(lt(dailyCountedIps.puzzleDay, addDays(today, -1)))
    .returning({ day: dailyCountedIps.puzzleDay });

  const tomorrow = addDays(today, 1);
  const [set] = await db
    .select({ gameNumber: dailySets.gameNumber })
    .from(dailySets)
    .where(
      and(
        eq(dailySets.puzzleDay, tomorrow),
        isNotNull(dailySets.botPar),
        isNotNull(dailySets.publishedAt),
        // Visible from the reset at the latest.
        lte(
          dailySets.publishedAt,
          sql`${startOfPuzzleDay(tomorrow).toISOString()}::timestamptz`,
        ),
      ),
    );
  return {
    ok: set !== undefined,
    prunedRateLimits,
    prunedCountedIps: counted.length,
    tomorrow: {
      day: tomorrow,
      gameNumber: set?.gameNumber ?? null,
      ready: set !== undefined,
    },
  };
}
