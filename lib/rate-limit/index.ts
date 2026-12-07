/**
 * Rate limiting behind an interface, so the backend can be swapped.
 *
 * The app uses `PostgresRateLimiter` (./postgres.ts), shared by every server
 * instance. `MemoryRateLimiter` keeps counters in process memory and is only
 * for unit tests: on serverless hosts each instance would count on its own.
 */
export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  /** Epoch milliseconds when the current window resets. */
  resetAt: number;
};

export interface RateLimiter {
  consume(
    key: string,
    limit: number,
    windowMs: number,
    now?: number,
  ): Promise<RateLimitResult>;
}

type Window = { count: number; resetAt: number };

/** Fixed-window counter per key, with pruning of expired windows. */
export class MemoryRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(private readonly maxKeys = 10_000) {}

  async consume(
    key: string,
    limit: number,
    windowMs: number,
    now: number = Date.now(),
  ): Promise<RateLimitResult> {
    let window = this.windows.get(key);
    if (!window || window.resetAt <= now) {
      if (!window && this.windows.size >= this.maxKeys) this.prune(now);
      window = { count: 0, resetAt: now + windowMs };
      this.windows.set(key, window);
    }
    if (window.count >= limit) {
      return { allowed: false, remaining: 0, resetAt: window.resetAt };
    }
    window.count += 1;
    return {
      allowed: true,
      remaining: limit - window.count,
      resetAt: window.resetAt,
    };
  }

  /** Number of tracked keys (for tests and monitoring). */
  get size(): number {
    return this.windows.size;
  }

  private prune(now: number): void {
    for (const [key, window] of this.windows) {
      if (window.resetAt <= now) this.windows.delete(key);
    }
    // Still full of live windows: drop the oldest entries.
    while (this.windows.size >= this.maxKeys) {
      const oldest = this.windows.keys().next().value;
      if (oldest === undefined) break;
      this.windows.delete(oldest);
    }
  }
}

/** Seconds until `resetAt`, at least 1, for the `Retry-After` header. */
export function retryAfterSeconds(
  resetAt: number,
  now: number = Date.now(),
): number {
  return Math.max(1, Math.ceil((resetAt - now) / 1000));
}
