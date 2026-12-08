import "server-only";

import { sql } from "drizzle-orm";

import { rateLimits } from "@/db/schema";
import type { Database } from "@/db/types";

import type { RateLimiter, RateLimitResult } from "./index";

/** Expired windows older than this are deleted by the occasional prune. */
const PRUNE_AFTER_MS = 60 * 60 * 1000;
/** Most rows one prune deletes. */
const PRUNE_BATCH = 500;

/**
 * Fixed-window rate limiter shared by every server instance, stored in
 * Postgres (`rate_limits`). Each check is one atomic upsert: a new or expired
 * window starts at 1, a live one is incremented, so concurrent requests can
 * never both take the last slot.
 */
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
   * `now`. Bounded and with nothing returned, so a prune inside a player's
   * request stays cheap. It runs on about 1 call in 50, so how long rows
   * (including hashed IPs) live depends on traffic: about an hour when busy,
   * days when quiet. A scheduled prune would bound it (security review L2).
   */
  async prune(now: number = Date.now()): Promise<void> {
    const cutoff = new Date(now - PRUNE_AFTER_MS).toISOString();
    await this.db.execute(sql`
      delete from ${rateLimits}
      where ctid in (
        select ctid from ${rateLimits}
        where ${rateLimits.resetAt} < ${cutoff}::timestamptz
        limit ${PRUNE_BATCH}
      )`);
  }
}
