import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { rateLimits } from "@/db/schema";
import { createTestDb, type TestDb } from "@/db/test/pglite";

import { PostgresRateLimiter } from "./postgres";

const MINUTE = 60_000;
const T0 = Date.parse("2026-12-07T12:00:00.000Z");

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

const limiter = () => new PostgresRateLimiter(t.db, 0);

describe("PostgresRateLimiter", () => {
  it("allows up to the limit, then blocks until the window resets", async () => {
    const l = limiter();
    const results = [];
    for (let i = 0; i < 4; i += 1)
      results.push(await l.consume("submit:player:a", 3, MINUTE, T0 + i));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0]);
    expect(results[3]!.resetAt).toBe(T0 + MINUTE);

    const later = await l.consume("submit:player:a", 3, MINUTE, T0 + MINUTE);
    expect(later).toMatchObject({
      allowed: true,
      remaining: 2,
      resetAt: T0 + 2 * MINUTE,
    });
  });

  it("counts keys independently", async () => {
    const l = limiter();
    await l.consume("ip:x", 1, MINUTE, T0);
    expect((await l.consume("ip:x", 1, MINUTE, T0)).allowed).toBe(false);
    expect((await l.consume("ip:y", 1, MINUTE, T0)).allowed).toBe(true);
  });

  it("shares counts between limiter instances (server instances)", async () => {
    const a = new PostgresRateLimiter(t.db, 0);
    const b = new PostgresRateLimiter(t.db, 0);
    expect((await a.consume("k", 2, MINUTE, T0)).allowed).toBe(true);
    expect((await b.consume("k", 2, MINUTE, T0)).allowed).toBe(true);
    expect((await a.consume("k", 2, MINUTE, T0)).allowed).toBe(false);
  });

  it("allows exactly the limit under parallel requests", async () => {
    const l = limiter();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => l.consume("burst", 5, MINUTE, T0)),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });

  it("prunes only windows that expired over an hour ago", async () => {
    const l = limiter();
    await l.consume("old", 1, MINUTE, T0 - 3 * 60 * MINUTE);
    await l.consume("recent", 1, MINUTE, T0 - 30 * MINUTE);
    await l.consume("live", 1, MINUTE, T0);
    expect(await l.prune(T0)).toBe(1);
    const keys = (await t.db.select().from(rateLimits)).map((r) => r.key);
    expect(keys.sort()).toEqual(["live", "recent"]);
  });

  it("prunes now and then on its own", async () => {
    const l = new PostgresRateLimiter(t.db, 1, () => 0);
    await l.consume("old", 1, MINUTE, T0 - 3 * 60 * MINUTE);
    await l.consume("new", 1, MINUTE, T0);
    const keys = (await t.db.select().from(rateLimits)).map((r) => r.key);
    expect(keys).toEqual(["new"]);
  });
});
