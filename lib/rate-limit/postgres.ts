import "server-only";

import { sql } from "drizzle-orm";

import { rateLimits } from "@/db/schema";
import type { Database } from "@/db/types";

import type { RateLimiter, RateLimitResult } from "./index";

/** Expired windows older than this are deleted by the occasional prune. */
const PRUNE_AFTER_MS = 60 * 60 * 1000;
/** Most rows one prune deletes. */
export const PRUNE_BATCH = 500;

/**
 * Fixed-window rate limiter shared by every server instance, stored in
 * Postgres (`rate_limits`). Each check is one atomic upsert: a new or expired
 * window starts at 1, a live one is incremented, so concurrent requests can
 * never both take the last slot.
 */
/** Rows from `db.execute`, whichever driver (postgres.js or PGlite) ran it. */
function rowsOf<T>(result: unknown): T[] {
  return Array.isArray(result)
    ? (result as T[])
    : ((result as { rows?: T[] }).rows ?? []);
}

export class PostgresRateLimiter implements RateLimiter {
  constructor(
    private readonly db: Database,
    /** Chance per call of pruning expired rows (injectable for tests). */
    private readonly pruneChance = 0.02,
    private readonly random: () => number = Math.random,
  ) {}

  async consume(
    key: string,
    limit: number,
    windowMs: number,
    now: number = Date.now(),
  ): Promise<RateLimitResult> {
    const nowAt = new Date(now).toISOString();
    const nextResetAt = new Date(now + windowMs).toISOString();
    const expired = sql`${rateLimits.resetAt} <= ${nowAt}::timestamptz`;
    const [row] = await this.db
      .insert(rateLimits)
      .values({ key, count: 1, resetAt: new Date(now + windowMs) })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
          resetAt: sql`case when ${expired} then ${nextResetAt}::timestamptz else ${rateLimits.resetAt} end`,
        },
      })
      .returning({ count: rateLimits.count, resetAt: rateLimits.resetAt });
    if (!row) throw new Error("rate limit upsert returned no row");

    if (this.random() < this.pruneChance) await this.prune(now);

    const resetAt = row.resetAt.getTime();
    return row.count <= limit
      ? { allowed: true, remaining: limit - row.count, resetAt }
      : { allowed: false, remaining: 0, resetAt };
  }

  /**
   * Deletes up to PRUNE_BATCH windows that expired more than an hour before
   * `now`. Bounded, so a prune inside a player's request stays cheap. It
   * runs on about 1 call in 50, and the daily job
   * (`/api/cron/daily`) prunes everything left: a row goes once its window
   * has been over for an hour and the next daily run comes, so about a day
   * for minute-long submit windows and up to about two days for the
   * day-long suggestion and feedback limits (security review L2). Returns
   * the number of rows deleted.
   */
  async prune(now: number = Date.now()): Promise<number> {
    const cutoff = new Date(now - PRUNE_AFTER_MS).toISOString();
    const rows = await this.db.execute<{ n: number }>(sql`
      with deleted as (
        delete from ${rateLimits}
        where ctid in (
          select ctid from ${rateLimits}
          where ${rateLimits.resetAt} < ${cutoff}::timestamptz
          limit ${PRUNE_BATCH}
        )
        returning 1
      )
      select count(*)::int as n from deleted`);
    return Number(rowsOf<{ n: number }>(rows)[0]?.n ?? 0);
  }
}
