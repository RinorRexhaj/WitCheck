import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { counters } from "@/db/schema";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { parsePuzzleDay } from "@/lib/time";

import {
  SHARE_EVENTS_PER_MINUTE,
  handleShareEvent,
  type ShareEventDeps,
} from "./share-event";

const DAY = parsePuzzleDay("2026-12-11")!;
let t: TestDb;
let limiter: MemoryRateLimiter;
beforeEach(async () => {
  t = await createTestDb();
  limiter = new MemoryRateLimiter();
});
afterEach(async () => {
  await t.close();
});

const deps = (over: Partial<ShareEventDeps> = {}): ShareEventDeps => ({
  db: t.db,
  day: DAY,
  now: Date.parse("2026-12-11T12:00:00.000Z"),
  ipHash: "ip-1",
  playerId: null,
  limiter,
  ...over,
});
async function counts() {
  const rows = await t.db.select().from(counters);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

describe("handleShareEvent", () => {
  it("counts a share all-time and for the day, and stores nothing else", async () => {
    expect((await handleShareEvent({ kind: "copy_text" }, deps())).status).toBe(
      204,
    );
    await handleShareEvent({ kind: "copy_text" }, deps());
    await handleShareEvent({ kind: "native" }, deps());
    expect(await counts()).toEqual({
      "shares:copy_text": 2,
      [`day:${DAY}:shares:copy_text`]: 2,
      "shares:native": 1,
      [`day:${DAY}:shares:native`]: 1,
    });
  });

  it("refuses unknown kinds", async () => {
    expect((await handleShareEvent({ kind: "tweet" }, deps())).status).toBe(
      400,
    );
    expect((await handleShareEvent("copy_text", deps())).status).toBe(400);
    expect(await counts()).toEqual({});
  });

  it(`stops counting after ${SHARE_EVENTS_PER_MINUTE} a minute from one IP`, async () => {
    for (let i = 0; i < SHARE_EVENTS_PER_MINUTE + 5; i++)
      await handleShareEvent({ kind: "copy_link" }, deps());
    expect((await counts())["shares:copy_link"]).toBe(SHARE_EVENTS_PER_MINUTE);
  });

  it("limits by player without a trusted proxy, and ignores anonymous calls", async () => {
    await handleShareEvent(
      { kind: "copy_link" },
      deps({ ipHash: null, playerId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }),
    );
    await handleShareEvent(
      { kind: "copy_link" },
      deps({ ipHash: null, playerId: null }),
    );
    expect((await counts())["shares:copy_link"]).toBe(1);
  });
});
