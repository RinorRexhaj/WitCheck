import { describe, expect, it } from "vitest";

import { MemoryRateLimiter, retryAfterSeconds } from "./index";

const MINUTE = 60_000;

describe("MemoryRateLimiter", () => {
  it("allows up to the limit, then blocks until the window resets", async () => {
    const limiter = new MemoryRateLimiter();
    const results = [];
    for (let i = 0; i < 4; i += 1) {
      results.push(await limiter.consume("player:a", 3, MINUTE, 1_000));
    }
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0]);
    expect(results[3]?.resetAt).toBe(1_000 + MINUTE);

    const later = await limiter.consume("player:a", 3, MINUTE, 1_000 + MINUTE);
    expect(later).toMatchObject({ allowed: true, remaining: 2 });
  });

  it("counts keys independently", async () => {
    const limiter = new MemoryRateLimiter();
    await limiter.consume("ip:x", 1, MINUTE, 0);
    expect((await limiter.consume("ip:x", 1, MINUTE, 0)).allowed).toBe(false);
    expect((await limiter.consume("ip:y", 1, MINUTE, 0)).allowed).toBe(true);
  });

  it("bounds memory by pruning old windows", async () => {
    const limiter = new MemoryRateLimiter(3);
    for (let i = 0; i < 10; i += 1) {
      await limiter.consume(`k${i}`, 1, MINUTE, i);
    }
    expect(limiter.size).toBeLessThanOrEqual(3);
  });
});

describe("retryAfterSeconds", () => {
  it("rounds up and never returns less than one second", () => {
    expect(retryAfterSeconds(10_500, 10_000)).toBe(1);
    expect(retryAfterSeconds(12_001, 10_000)).toBe(3);
    expect(retryAfterSeconds(9_000, 10_000)).toBe(1);
  });
});
