import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { handleSubmit } from "@/lib/api/submit";
import type { SubmitResponse } from "@/lib/contracts/api";
import { FORBIDDEN_PUBLIC_KEYS } from "@/lib/contracts/daily";
import { suggestionSchema } from "@/lib/contracts/suggest";
import { VALID_SUGGESTION } from "@/lib/api/suggest.fixtures";
import { getPublicDailySet } from "@/lib/daily";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { loadDayResult } from "@/lib/results";
import { saveSuggestion } from "@/lib/suggestions";
import { parsePuzzleDay } from "@/lib/time";

import { importCandidates } from "./candidates";
import { dailyPlayerResults, dailySetRounds, puzzles } from "./schema";
import { seedDay } from "./seed-data";
import {
  listSuggestions,
  setSuggestionStatus,
  suggestionToCandidate,
} from "./suggestions-admin";
import { createTestDb, type TestDb } from "./test/pglite";

const DAY = parsePuzzleDay("2026-12-07")!;
const ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BOB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
  await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
  await saveSuggestion(t.db, ALICE, suggestionSchema.parse(VALID_SUGGESTION));
});
afterEach(async () => {
  await t.close();
});

async function play(playerId: string) {
  const responses: SubmitResponse[] = [];
  for (const [index, choice] of ["B", "A", "C", "B", "A"].entries()) {
    const result = await handleSubmit(
      { day: DAY, round: index + 1, choice },
      {
        db: t.db,
        now: new Date(`${DAY}T12:00:00.000Z`),
        playerId,
        ipHash: null,
        limiter: new MemoryRateLimiter(),
        limits: { playerPerMinute: 100, ipPerMinute: 100 },
      },
    );
    responses.push(result.body as SubmitResponse);
  }
  return responses;
}

/** Makes round 1's puzzle Alice's suggestion, as the importer would. */
async function creditRoundOne() {
  const [suggestion] = await listSuggestions(t.db);
  const [round] = await t.db
    .select({ puzzleId: dailySetRounds.puzzleId })
    .from(dailySetRounds)
    .where(
      sql`${dailySetRounds.puzzleDay} = ${DAY} and ${dailySetRounds.round} = 1`,
    );
  await t.db
    .update(puzzles)
    .set({
      credit: "Sam",
      submissionId: suggestion!.id,
      submitterPlayerId: ALICE,
    })
    .where(eq(puzzles.id, round!.puzzleId));
}

describe("reviewing suggestions", () => {
  it("lists and records decisions", async () => {
    const [row] = await listSuggestions(t.db, "new");
    expect(row).toMatchObject({ playerId: ALICE, status: "new" });
    expect(await setSuggestionStatus(t.db, row!.id, "accepted", "nice")).toBe(
      true,
    );
    expect(await listSuggestions(t.db, "new")).toEqual([]);
    expect((await listSuggestions(t.db, "accepted"))[0]!.reviewNote).toBe(
      "nice",
    );
    expect(
      await setSuggestionStatus(
        t.db,
        "00000000-0000-4000-8000-000000000000",
        "rejected",
        null,
      ),
    ).toBe(false);
  });

  it("drafts a valid pending candidate, credited, and imports it with its author", async () => {
    const [row] = await listSuggestions(t.db);
    const candidate = suggestionToCandidate(
      row!,
      "altered-classic-community-0001",
    );
    expect(candidate).toMatchObject({
      review: "pending",
      roundType: "altered_classic",
      answerKey: "A",
      credit: "Sam",
      submissionId: row!.id,
    });
    await importCandidates(t.db, [candidate]);
    const [puzzle] = await t.db
      .select()
      .from(puzzles)
      .where(eq(puzzles.slug, "altered-classic-community-0001"));
    expect(puzzle).toMatchObject({
      credit: "Sam",
      submissionId: row!.id,
      submitterPlayerId: ALICE,
      status: "draft",
    });
  });

  it("credits an anonymous suggestion to 'a player'", async () => {
    const [row] = await listSuggestions(t.db);
    expect(
      suggestionToCandidate({ ...row!, creditName: null }, "x-1").credit,
    ).toBe("a player");
  });

  it("imports a suggestion from another database with its credit but no author link", async () => {
    // A committed community candidate carries a production suggestion ID,
    // which dev and CI databases don't have.
    const [row] = await listSuggestions(t.db);
    const candidate = suggestionToCandidate(
      { ...row!, id: "00000000-0000-4000-8000-000000000000" },
      "altered-classic-community-0002",
    );
    const warnings: string[] = [];
    await importCandidates(t.db, [candidate], {
      warn: (message) => warnings.push(message),
    });
    const [puzzle] = await t.db
      .select()
      .from(puzzles)
      .where(eq(puzzles.slug, "altered-classic-community-0002"));
    expect(puzzle).toMatchObject({
      credit: "Sam",
      submissionId: null,
      submitterPlayerId: null,
    });
    expect(warnings).toEqual([expect.stringMatching(/isn't in this database/)]);
  });

  it("refuses a missing suggestion when strict (production)", async () => {
    const [row] = await listSuggestions(t.db);
    const candidate = suggestionToCandidate(
      { ...row!, id: "00000000-0000-4000-8000-000000000000" },
      "altered-classic-community-0003",
    );
    await expect(
      importCandidates(t.db, [candidate], { strictSubmissions: true }),
    ).rejects.toThrow(/No player suggestion/);
  });
});

describe("a suggested puzzle in play", () => {
  it("is credited only after the round is answered, never in the payload", async () => {
    await creditRoundOne();
    const payload = await getPublicDailySet(
      t.db,
      DAY,
      new Date(`${DAY}T12:00:00.000Z`),
    );
    const json = JSON.stringify(payload);
    for (const key of FORBIDDEN_PUBLIC_KEYS)
      expect(json, key).not.toContain(`"${key}"`);
    expect(json).not.toContain("Sam");

    const responses = await play(BOB);
    expect(responses[0]!.credit).toBe("Sam");
    expect(responses[1]!.credit).toBe("[FAKE PLAYER]"); // the seed's example
    expect(responses[2]!.credit).toBeNull();
    const result = await loadDayResult(t.db, BOB, DAY);
    expect(result!.rounds[0]!.credit).toBe("Sam");
  });

  it("doesn't count its author's game that day; others count", async () => {
    await creditRoundOne();
    await play(ALICE);
    await play(BOB);
    const rows = await t.db.select().from(dailyPlayerResults);
    const counted = Object.fromEntries(
      rows.map((r) => [r.playerId, r.counted]),
    );
    expect(counted).toEqual({ [ALICE]: false, [BOB]: true });
    // Alice's own result is still recorded and shown to her.
    expect((await loadDayResult(t.db, ALICE, DAY))!.finished).toBe(true);
  });
});
