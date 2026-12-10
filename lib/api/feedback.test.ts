import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { feedback } from "@/db/schema";
import { seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { parsePuzzleDay } from "@/lib/time";

import {
  handleFeedback,
  FEEDBACK_PER_DAY,
  type FeedbackDeps,
} from "./feedback";
import { feedbackForm } from "./feedback.fixtures";
import { HONEYPOT_FIELD } from "./form-state";
import { handleSubmit } from "./submit";

const DAY = parsePuzzleDay("2026-12-07")!;
const ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BOB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const UA = "Mozilla/5.0 (Test; e2e) Gecko/20100101 Firefox/200.0";

let t: TestDb;
let limiter: MemoryRateLimiter;
beforeEach(async () => {
  t = await createTestDb();
  await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
  limiter = new MemoryRateLimiter();
});
afterEach(async () => {
  await t.close();
});

const deps = (over: Partial<FeedbackDeps> = {}): FeedbackDeps => ({
  db: t.db,
  playerId: ALICE,
  ipHash: "ip-1",
  limiter,
  now: Date.parse("2026-12-07T12:00:00.000Z"),
  userAgent: UA,
  ...over,
});
const stored = () => t.db.select().from(feedback);

async function answerRound(playerId: string, round: number) {
  await handleSubmit(
    { day: DAY, round, choice: "A" },
    {
      db: t.db,
      now: new Date(`${DAY}T12:00:00.000Z`),
      playerId,
      ipHash: null,
      limiter: new MemoryRateLimiter(),
      limits: { playerPerMinute: 100, ipPerMinute: 100 },
    },
  );
}

describe("handleFeedback", () => {
  it("stores a bug report with its page, and never echoes it back", async () => {
    const state = await handleFeedback(feedbackForm(), deps());
    expect(state.status).toBe("sent");
    expect(JSON.stringify(state)).not.toContain("Next round");
    const [row] = await stored();
    expect(row).toMatchObject({
      playerId: ALICE,
      kind: "bug",
      page: "/play",
      puzzleId: null,
      userAgent: null, // the box wasn't ticked
      status: "new",
    });
  });

  it("stores the browser only when the player ticks the box", async () => {
    await handleFeedback(feedbackForm({ device: "yes" }), deps());
    expect((await stored())[0]!.userAgent).toBe(UA);
  });

  it("links a puzzle report to the puzzle of a round the player answered", async () => {
    await answerRound(ALICE, 2);
    await handleFeedback(
      feedbackForm({ kind: "puzzle", day: DAY, round: "2" }),
      deps(),
    );
    const [row] = await stored();
    expect(row!.puzzleId).not.toBeNull();
    expect(row).toMatchObject({ kind: "puzzle", puzzleDay: DAY, round: 2 });
  });

  it("never links a round the player hasn't answered", async () => {
    await answerRound(BOB, 3); // someone else answered it
    await handleFeedback(
      feedbackForm({ kind: "puzzle", day: DAY, round: "3" }),
      deps(),
    );
    expect((await stored())[0]!.puzzleId).toBeNull();
  });

  it("drops malformed context instead of failing", async () => {
    await handleFeedback(
      feedbackForm({
        page: "https://evil.example/x",
        day: "yesterday",
        round: "9",
      }),
      deps(),
    );
    expect((await stored())[0]).toMatchObject({
      page: null,
      puzzleDay: null,
      round: null,
    });
  });

  it("refuses without a signed player, and explains bad fields", async () => {
    expect(
      (await handleFeedback(feedbackForm(), deps({ playerId: null }))).status,
    ).toBe("error");
    const state = await handleFeedback(
      feedbackForm({ kind: "rant", message: "  " }),
      deps(),
    );
    expect(Object.keys(state.fieldErrors).sort()).toEqual(["kind", "message"]);
    expect(
      (
        await handleFeedback(
          feedbackForm({ message: "x".repeat(2_001) }),
          deps(),
        )
      ).fieldErrors.message,
    ).toMatch(/2,000/);
    expect(await stored()).toEqual([]);
  });

  it("answers a filled honeypot as sent, and drops it", async () => {
    const state = await handleFeedback(
      feedbackForm({ [HONEYPOT_FIELD]: "spam" }),
      deps(),
    );
    expect(state.status).toBe("sent");
    expect(await stored()).toEqual([]);
  });

  it(`allows ${FEEDBACK_PER_DAY} a day per IP`, async () => {
    for (let i = 0; i < FEEDBACK_PER_DAY; i++)
      await handleFeedback(
        feedbackForm(),
        deps({ playerId: i % 2 ? BOB : ALICE }),
      );
    const limited = await handleFeedback(
      feedbackForm(),
      deps({ playerId: BOB }),
    );
    expect(limited.status).toBe("error");
    expect(await stored()).toHaveLength(FEEDBACK_PER_DAY);
  });
});
