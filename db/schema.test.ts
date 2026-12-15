import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { parsePuzzleDay } from "@/lib/time";

import {
  dailySetRounds,
  dailySets,
  modelResults,
  modelRuns,
  players,
  puzzles,
  submissions,
} from "./schema";
import { SEED_MODEL_ID, seedDay } from "./seed-data";
import { createTestDb, expectPgError, type TestDb } from "./test/pglite";

const DAY = parsePuzzleDay("2026-12-07")!;
const PLAYER = "11111111-1111-4111-8111-111111111111";

const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
const RESTRICT_VIOLATION = "23001";

let t: TestDb;

beforeAll(async () => {
  t = await createTestDb();
  await seedDay(t.db, DAY);
});

afterAll(async () => {
  await t.close();
});

async function seededRun() {
  const [run] = await t.db.select().from(modelRuns).limit(1);
  if (!run) throw new Error("seed produced no model runs");
  return run;
}

describe("migrations", () => {
  it("create the data model and pilot tables", async () => {
    const { rows } = await t.client.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' order by c.relname`,
    );
    expect(rows.map((r) => r.relname)).toEqual([
      "app_meta",
      "counters",
      "daily_counted_ips",
      "daily_player_results",
      "daily_set_rounds",
      "daily_sets",
      "feedback",
      "model_results",
      "model_runs",
      "models",
      "pilot_responses",
      "pilot_session_puzzles",
      "pilot_sessions",
      "players",
      "puzzle_submissions",
      "puzzles",
      "rate_limits",
      "shares",
      "submissions",
    ]);
  });

  it("enable row-level security on every public table", async () => {
    const { rows } = await t.client.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });

  it("return puzzle days as YYYY-MM-DD strings", async () => {
    const [set] = await t.db
      .select({ day: dailySets.puzzleDay })
      .from(dailySets);
    expect(set?.day).toBe("2026-12-07");
  });
});

describe("puzzles", () => {
  it("reject an answer key that is not one of the options", async () => {
    const code = await expectPgError(
      t.db.insert(puzzles).values({
        roundType: "physics",
        prompt: "[PLACEHOLDER]",
        options: [
          { key: "A", label: "a" },
          { key: "B", label: "b" },
        ],
        answerKey: "C",
        sourceNote: "test",
      }),
    );
    expect(code).toBe(CHECK_VIOLATION);
  });

  it("reject an unknown round type", async () => {
    const code = await expectPgError(
      t.db
        .execute(sql`insert into puzzles (round_type, prompt, options, answer_key, source_note)
        values ('sarcasm', 'x', '[{"key":"A","label":"a"}]', 'A', 'test')`),
    );
    expect(code).toBe(CHECK_VIOLATION);
  });

  it("can't return within 14 days (more in db/reuse.test.ts)", async () => {
    const [round] = await t.db.select().from(dailySetRounds).limit(1);
    await t.db.insert(dailySets).values({
      puzzleDay: "2026-12-08",
      gameNumber: 9999,
      bossModelId: SEED_MODEL_ID,
    });
    const code = await expectPgError(
      t.db.insert(dailySetRounds).values({
        puzzleDay: "2026-12-08",
        round: 1,
        puzzleId: round!.puzzleId,
      }),
    );
    expect(code).toBe(RESTRICT_VIOLATION);
    await t.db.delete(dailySets).where(eq(dailySets.puzzleDay, "2026-12-08"));
  });
});

describe("submissions", () => {
  beforeAll(async () => {
    await t.db.insert(players).values({ id: PLAYER });
  });

  it("allow exactly one answer per player, day and round", async () => {
    const first = await t.db
      .insert(submissions)
      .values({
        playerId: PLAYER,
        puzzleDay: DAY,
        round: 1,
        choice: "A",
        isCorrect: false,
      })
      .onConflictDoNothing()
      .returning();
    expect(first).toHaveLength(1);

    const retry = await t.db
      .insert(submissions)
      .values({
        playerId: PLAYER,
        puzzleDay: DAY,
        round: 1,
        choice: "B",
        isCorrect: true,
      })
      .onConflictDoNothing()
      .returning();
    expect(retry).toHaveLength(0);

    const code = await expectPgError(
      t.db.insert(submissions).values({
        playerId: PLAYER,
        puzzleDay: DAY,
        round: 1,
        choice: "B",
        isCorrect: true,
      }),
    );
    expect(code).toBe(UNIQUE_VIOLATION);

    const stored = await t.db
      .select()
      .from(submissions)
      .where(eq(submissions.playerId, PLAYER));
    expect(stored).toHaveLength(1);
    expect(stored[0]?.choice).toBe("A");
  });

  it("reject a round that is not part of a published daily set", async () => {
    const code = await expectPgError(
      t.db.insert(submissions).values({
        playerId: PLAYER,
        puzzleDay: "2026-12-09",
        round: 1,
        choice: "A",
        isCorrect: false,
      }),
    );
    expect(code).toBe(FOREIGN_KEY_VIOLATION);
  });

  it("reject round numbers outside 1–5", async () => {
    const code = await expectPgError(
      t.db.insert(submissions).values({
        playerId: PLAYER,
        puzzleDay: DAY,
        round: 6,
        choice: "A",
        isCorrect: false,
      }),
    );
    expect(code).toBe(CHECK_VIOLATION);
  });

  it("reject an unknown player", async () => {
    const code = await expectPgError(
      t.db.insert(submissions).values({
        playerId: "22222222-2222-4222-8222-222222222222",
        puzzleDay: DAY,
        round: 2,
        choice: "A",
        isCorrect: false,
      }),
    );
    expect(code).toBe(FOREIGN_KEY_VIOLATION);
  });
});

describe("model_runs are immutable", () => {
  it("reject updates", async () => {
    const run = await seededRun();
    const code = await expectPgError(
      t.db
        .update(modelRuns)
        .set({ isCorrect: !run.isCorrect })
        .where(eq(modelRuns.id, run.id)),
    );
    expect(code).toBe(RESTRICT_VIOLATION);
  });

  it("reject deletes", async () => {
    const run = await seededRun();
    const code = await expectPgError(
      t.db.delete(modelRuns).where(eq(modelRuns.id, run.id)),
    );
    expect(code).toBe(RESTRICT_VIOLATION);
  });

  it("reject truncate", async () => {
    const code = await expectPgError(
      t.db.execute(sql`truncate model_runs cascade`),
    );
    expect(code).toBe(RESTRICT_VIOLATION);
  });

  it("still accept new runs", async () => {
    const run = await seededRun();
    const inserted = await t.db
      .insert(modelRuns)
      .values({ ...run, id: undefined, runIndex: 99, createdAt: undefined })
      .returning({ id: modelRuns.id });
    expect(inserted).toHaveLength(1);
  });

  it("reject an unparseable run that is graded", async () => {
    const run = await seededRun();
    const code = await expectPgError(
      t.db.insert(modelRuns).values({
        ...run,
        id: undefined,
        runIndex: 100,
        parseStatus: "unparseable",
        parsedAnswer: null,
        isCorrect: false,
      }),
    );
    expect(code).toBe(CHECK_VIOLATION);
  });

  it("require reasoning, max_tokens and system_prompt in settings", async () => {
    const run = await seededRun();
    const code = await expectPgError(
      t.db.insert(modelRuns).values({
        ...run,
        id: undefined,
        runIndex: 101,
        settings: { reasoning: "default" } as never,
      }),
    );
    expect(code).toBe(CHECK_VIOLATION);
  });
});

describe("model_results", () => {
  it("reject more correct runs than runs", async () => {
    const run = await seededRun();
    const code = await expectPgError(
      t.db
        .update(modelResults)
        .set({ correct: 4 })
        .where(eq(modelResults.puzzleId, run.puzzleId)),
    );
    expect(code).toBe(CHECK_VIOLATION);
  });
});
