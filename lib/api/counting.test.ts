import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  COUNTED_PER_IP_PER_DAY,
  MIN_COOKIE_AGE_MS,
  MIN_PLAY_MS,
} from "@/db/day-result";
import { counters, dailyPlayerResults, shares } from "@/db/schema";
import { seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { parsePuzzleDay } from "@/lib/time";

import { handleSubmit } from "./submit";

const DAY = parsePuzzleDay("2026-12-07")!;
const START = Date.parse("2026-12-07T12:00:00.000Z");
const WIN = ["B", "A", "C", "B", "A"]; // the seed's answers: a win over par 2
const player = (n: number) =>
  `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
});
afterEach(async () => {
  await t.close();
});

/** Plays a whole day, one answer every `stepMs`, with the counting context. */
async function playDay(
  n: number,
  opts: { cookieAgeMs: number; stepMs: number; ipKey: string | null },
) {
  for (const [index, choice] of WIN.entries()) {
    const now = new Date(START + index * opts.stepMs);
    const result = await handleSubmit(
      { day: DAY, round: index + 1, choice },
      {
        db: t.db,
        now,
        playerId: player(n),
        ipHash: null,
        limiter: new MemoryRateLimiter(),
        limits: { playerPerMinute: 100, ipPerMinute: 100 },
        counting: {
          issuedAt: new Date(START - opts.cookieAgeMs),
          ipKey: opts.ipKey,
        },
      },
    );
    expect(result.status).toBe(200);
  }
}

async function countedFlags() {
  return (await t.db.select().from(dailyPlayerResults))
    .sort((a, b) => a.playerId.localeCompare(b.playerId))
    .map((r) => r.counted);
}

async function daysBeat() {
  const rows = await t.db.select().from(counters);
  return rows.find((r) => r.key === "days:beat")?.value ?? 0;
}

const HUMAN = { cookieAgeMs: MIN_COOKIE_AGE_MS, stepMs: MIN_PLAY_MS / 4 };

describe("which finished games count publicly", () => {
  it("counts an aged cookie at human speed", async () => {
    await playDay(1, { ...HUMAN, ipKey: "ip-a" });
    expect(await countedFlags()).toEqual([true]);
    expect(await daysBeat()).toBe(1);
  });

  it("doesn't count a brand-new cookie, but keeps the personal result", async () => {
    await playDay(1, { ...HUMAN, cookieAgeMs: 0, ipKey: "ip-a" });
    expect(await countedFlags()).toEqual([false]);
    expect(await daysBeat()).toBe(0);
    expect(await t.db.select().from(shares)).toHaveLength(1);
  });

  it("counts a new player who finishes 30 s after arriving, not sooner", async () => {
    // The first answer comes 9 s or 10 s after arriving, the last 20 s later.
    await playDay(1, { cookieAgeMs: 9_000, stepMs: 5_000, ipKey: "ip-a" });
    await playDay(2, { cookieAgeMs: 10_000, stepMs: 5_000, ipKey: "ip-a" });
    expect(await countedFlags()).toEqual([false, true]);
  });

  it("doesn't count a game answered faster than a person could", async () => {
    await playDay(1, { ...HUMAN, stepMs: 1_000, ipKey: "ip-a" });
    expect(await countedFlags()).toEqual([false]);
  });

  it(`counts at most ${COUNTED_PER_IP_PER_DAY} games per IP per day`, async () => {
    for (let n = 1; n <= COUNTED_PER_IP_PER_DAY + 2; n += 1)
      await playDay(n, { ...HUMAN, ipKey: "ip-a" });
    await playDay(9, { ...HUMAN, ipKey: "ip-b" });
    const flags = await countedFlags();
    expect(flags.filter(Boolean)).toHaveLength(COUNTED_PER_IP_PER_DAY + 1);
    expect(await daysBeat()).toBe(COUNTED_PER_IP_PER_DAY + 1);
  });

  it("counts without an IP cap when there is no trusted proxy", async () => {
    for (let n = 1; n <= COUNTED_PER_IP_PER_DAY + 1; n += 1)
      await playDay(n, { ...HUMAN, ipKey: null });
    expect((await countedFlags()).every(Boolean)).toBe(true);
  });
});
