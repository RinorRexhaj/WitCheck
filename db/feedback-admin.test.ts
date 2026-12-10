import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { handleFeedback } from "@/lib/api/feedback";
import { feedbackForm } from "@/lib/api/feedback.fixtures";
import { handleSubmit } from "@/lib/api/submit";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { parsePuzzleDay } from "@/lib/time";

import {
  groupPuzzleReports,
  listFeedback,
  setFeedbackStatus,
} from "./feedback-admin";
import { seedDay } from "./seed-data";
import { createTestDb, type TestDb } from "./test/pglite";

const DAY = parsePuzzleDay("2026-12-07")!;
const PLAYERS = [
  "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
];

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
});
afterEach(async () => {
  await t.close();
});

async function report(playerId: string, overrides: Record<string, string>) {
  await handleFeedback(feedbackForm(overrides), {
    db: t.db,
    playerId,
    ipHash: null,
    limiter: new MemoryRateLimiter(),
    now: Date.parse(`${DAY}T12:00:00.000Z`),
    userAgent: null,
  });
}

async function answer(playerId: string, round: number) {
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

describe("reviewing feedback", () => {
  it("groups puzzle reports by puzzle, most-reported first", async () => {
    for (const player of PLAYERS) {
      await answer(player, 1);
      await report(player, { kind: "puzzle", day: DAY, round: "1" });
    }
    await answer(PLAYERS[0]!, 2);
    await report(PLAYERS[0]!, { kind: "puzzle", day: DAY, round: "2" });
    await report(PLAYERS[1]!, { kind: "bug" });

    const rows = await listFeedback(t.db);
    expect(rows).toHaveLength(5);
    const groups = groupPuzzleReports(rows);
    expect(groups.map((g) => g.reports.length)).toEqual([3, 1]);
    expect(
      (await listFeedback(t.db, { kind: "bug" })).map((r) => r.kind),
    ).toEqual(["bug"]);
  });

  it("records decisions", async () => {
    await report(PLAYERS[0]!, { kind: "idea", message: "Dark mode please" });
    const [row] = await listFeedback(t.db, { status: "new" });
    expect(
      await setFeedbackStatus(t.db, row!.id, "done", "already there"),
    ).toBe(true);
    expect(await listFeedback(t.db, { status: "new" })).toEqual([]);
    expect((await listFeedback(t.db, { status: "done" }))[0]!.reviewNote).toBe(
      "already there",
    );
  });
});
