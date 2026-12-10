import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { puzzleSubmissions } from "@/db/schema";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { MemoryRateLimiter } from "@/lib/rate-limit";

import {
  HONEYPOT_FIELD,
  SUGGESTIONS_PER_DAY,
  handleSuggestion,
  type SuggestDeps,
} from "./suggest";
import { suggestionForm } from "./suggest.fixtures";

const ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BOB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const NOW = Date.parse("2026-12-10T12:00:00.000Z");

let t: TestDb;
let limiter: MemoryRateLimiter;
beforeEach(async () => {
  t = await createTestDb();
  limiter = new MemoryRateLimiter();
});
afterEach(async () => {
  await t.close();
});

const deps = (over: Partial<SuggestDeps> = {}): SuggestDeps => ({
  db: t.db,
  playerId: ALICE,
  ipHash: "ip-1",
  limiter,
  now: NOW,
  ...over,
});
const stored = () => t.db.select().from(puzzleSubmissions);

describe("handleSuggestion", () => {
  it("stores a valid suggestion and never echoes it back", async () => {
    const state = await handleSuggestion(suggestionForm(), deps());
    expect(state.status).toBe("sent");
    expect(JSON.stringify(state)).not.toContain("farmer");
    const [row] = await stored();
    expect(row).toMatchObject({
      playerId: ALICE,
      kind: "altered_classic",
      options: ["1", "7", "3"],
      answerKey: "A",
      creditName: "Sam",
      status: "new",
    });
  });

  it("stores empty optional fields as null", async () => {
    await handleSuggestion(
      suggestionForm({ source: "  ", credit: "" }),
      deps(),
    );
    const [row] = await stored();
    expect(row).toMatchObject({ sourceNote: null, creditName: null });
  });

  it("refuses without a signed player", async () => {
    const state = await handleSuggestion(
      suggestionForm(),
      deps({ playerId: null }),
    );
    expect(state.status).toBe("error");
    expect(await stored()).toEqual([]);
  });

  it("answers a filled honeypot as sent, and drops it", async () => {
    const state = await handleSuggestion(
      suggestionForm({ [HONEYPOT_FIELD]: "https://spam.example" }),
      deps(),
    );
    expect(state.status).toBe("sent");
    expect(await stored()).toEqual([]);
  });

  it("explains each problem next to its field", async () => {
    const state = await handleSuggestion(
      suggestionForm({
        prompt: "",
        answer: null,
        rights: null,
        credit: "<script>",
        kind: "trivia",
      }),
      deps(),
    );
    expect(state.status).toBe("error");
    expect(Object.keys(state.fieldErrors).sort()).toEqual(
      ["answer", "credit", "kind", "prompt", "rights"].sort(),
    );
    expect(await stored()).toEqual([]);
  });

  it("needs three different options", async () => {
    const state = await handleSuggestion(
      suggestionForm({ optionB: " 1 " }),
      deps(),
    );
    expect(state.fieldErrors.optionC).toMatch(/different/);
    expect(await stored()).toEqual([]);
  });

  it("refuses text past the limits", async () => {
    const state = await handleSuggestion(
      suggestionForm({ prompt: "x".repeat(601) }),
      deps(),
    );
    expect(state.fieldErrors.prompt).toMatch(/600/);
  });

  it(`allows ${SUGGESTIONS_PER_DAY} a day per IP, across players`, async () => {
    for (let i = 0; i < SUGGESTIONS_PER_DAY; i++)
      expect(
        (
          await handleSuggestion(
            suggestionForm(),
            deps({ playerId: i ? BOB : ALICE }),
          )
        ).status,
      ).toBe("sent");
    const limited = await handleSuggestion(
      suggestionForm(),
      deps({ playerId: BOB }),
    );
    expect(limited.status).toBe("error");
    expect(limited.message).toMatch(/tomorrow/);
    expect(await stored()).toHaveLength(SUGGESTIONS_PER_DAY);
  });

  it(`allows ${SUGGESTIONS_PER_DAY} a day per player, across IPs`, async () => {
    for (let i = 0; i < SUGGESTIONS_PER_DAY; i++)
      await handleSuggestion(suggestionForm(), deps({ ipHash: `ip-${i}` }));
    const limited = await handleSuggestion(
      suggestionForm(),
      deps({ ipHash: "ip-new" }),
    );
    expect(limited.status).toBe("error");
  });
});
