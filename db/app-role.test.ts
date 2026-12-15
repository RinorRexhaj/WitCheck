/**
 * The web app's database role (migration 0006): every app flow works as
 * `witcheck_app`, every write the app must never make is refused, and the
 * grants and policies match this file exactly, so a new table can't be
 * added without deciding what the app may do with it.
 */
import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadArchivedDay } from "@/lib/archive";
import { handleRuns } from "@/lib/api/runs";
import { getStats } from "@/lib/api/stats";
import { handleFeedback } from "@/lib/api/feedback";
import { feedbackForm } from "@/lib/api/feedback.fixtures";
import { handleSubmit } from "@/lib/api/submit";
import { runDailyJobs } from "@/lib/cron";
import { handleSuggestion } from "@/lib/api/suggest";
import { VALID_SUGGESTION } from "@/lib/api/suggest.fixtures";
import type { SubmitResponse } from "@/lib/contracts/api";
import { getPublicDailySet } from "@/lib/daily";
import { createPilotSession, pilotState, recordPilotAnswer } from "@/lib/pilot";
import { isReturningPlayer } from "@/lib/players";
import { parseCandidate } from "@/lib/puzzles/candidate";
import { PostgresRateLimiter } from "@/lib/rate-limit/postgres";
import {
  loadDayResult,
  loadGlobalTally,
  loadPlayerRecord,
} from "@/lib/results";
import { addDays, parsePuzzleDay } from "@/lib/time";

import { importCandidates } from "./candidates";
import {
  dailySets,
  feedback,
  modelResults,
  modelRuns,
  puzzleSubmissions,
  puzzles,
  submissions,
} from "./schema";
import { SEED_ASSETS, SEED_MODEL_ID, seedDay } from "./seed-data";
import { createTestDb, expectPgError, type TestDb } from "./test/pglite";

const ROLE = "witcheck_app";
const DAY = parsePuzzleDay("2026-12-07")!;
const NOW = new Date("2026-12-07T12:00:00.000Z");
const ALICE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const INSUFFICIENT_PRIVILEGE = "42501";

type Command = "SELECT" | "INSERT" | "UPDATE" | "DELETE";

/** What the app may do with each table. Change only with a migration. */
const APP_ACCESS: Record<string, Command[]> = {
  feedback: ["INSERT"],
  puzzle_submissions: ["INSERT"],
  app_meta: ["SELECT"],
  counters: ["SELECT", "INSERT", "UPDATE"],
  daily_counted_ips: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  daily_player_results: ["SELECT", "INSERT"],
  daily_set_rounds: ["SELECT"],
  daily_sets: ["SELECT"],
  model_results: ["SELECT"],
  model_runs: ["SELECT"],
  models: ["SELECT"],
  pilot_responses: ["SELECT", "INSERT"],
  pilot_session_puzzles: ["SELECT", "INSERT"],
  pilot_sessions: ["SELECT", "INSERT", "UPDATE"], // UPDATE: finished_at only
  players: ["SELECT", "INSERT"],
  puzzles: ["SELECT"],
  rate_limits: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  shares: ["SELECT", "INSERT"],
  submissions: ["SELECT", "INSERT"],
};

let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
  // Set up as the owner, then act as the app.
  await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
  await importCandidates(
    t.db,
    (["physics", "altered_classic", "shell_game", "grid_rule"] as const).map(
      (roundType) =>
        parseCandidate({
          id: `${roundType.replace("_", "-")}-role-test-0001`,
          roundType,
          prompt: `Prompt ${roundType}`,
          options: [
            { key: "A", label: "Clockwise" },
            { key: "B", label: "Counter" },
            { key: "C", label: "Jammed" },
          ],
          answerKey: "A",
          answerRule: "A is right.",
          assets: SEED_ASSETS[roundType],
          generator: null,
          sourceNote: "Test",
          review: "approved",
        }),
    ),
  );
  await t.client.exec(`SET ROLE ${ROLE}`);
});

afterEach(async () => {
  await t.close();
});

describe("as witcheck_app", () => {
  it("plays a whole day, reveals results and keeps records", async () => {
    const limiter = new PostgresRateLimiter(t.db, 1); // prune on every call
    expect(await getPublicDailySet(t.db, DAY, NOW)).not.toBeNull();
    for (const [index, choice] of ["B", "A", "C", "B", "A"].entries()) {
      const result = await handleSubmit(
        { day: DAY, round: index + 1, choice },
        {
          db: t.db,
          now: NOW,
          playerId: ALICE,
          ipHash: "hashed-ip",
          limiter,
          limits: { playerPerMinute: 10, ipPerMinute: 30 },
        },
      );
      expect(result.status).toBe(200);
      expect((result.body as SubmitResponse).correct).toBe(true);
    }

    const day = await loadDayResult(t.db, ALICE, DAY);
    // The archive asks the database whether the day was played (0015).
    const archived = await loadArchivedDay(
      t.db,
      day!.gameNumber,
      addDays(DAY, 1),
    );
    expect(archived?.day).toBe(DAY);
    expect(day).toMatchObject({ finished: true, score: 6, beatBoss: true });
    const runs = await handleRuns(
      { puzzle: day!.rounds[0]!.puzzleId },
      { db: t.db, playerId: ALICE },
    );
    expect(runs.status).toBe(200);
    expect(
      await loadPlayerRecord(t.db, ALICE, DAY, SEED_MODEL_ID),
    ).toMatchObject({ streak: 1, bossesSlain: 1 });
    expect((await loadGlobalTally(t.db, DAY)).allTime.beat).toBe(1);
    expect((await getStats(t.db, DAY)).allTime.correct).toBe(5);
    expect(await isReturningPlayer(t.db, ALICE)).toBe(true);
  });

  it("runs a playtest from start to finish", async () => {
    const session = await createPilotSession(t.db, ALICE);
    expect(session).not.toBeNull();
    for (;;) {
      const state = await pilotState(t.db, session!);
      if (state.status !== "playing") {
        expect(state.status).toBe("finished");
        break;
      }
      expect(
        await recordPilotAnswer(t.db, {
          sessionId: session!,
          puzzleId: state.puzzle.id,
          choice: "A",
          ms: 1_000,
        }),
      ).toBe("recorded");
    }
  });

  it("can send a suggestion but never read or change one", async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries(VALID_SUGGESTION))
      form.set(key, value);
    const sent = await handleSuggestion(form, {
      db: t.db,
      playerId: ALICE,
      ipHash: "hashed-ip",
      limiter: new PostgresRateLimiter(t.db, 0),
      now: NOW.getTime(),
    });
    expect(sent.status).toBe("sent");
    for (const query of [
      t.db.select().from(puzzleSubmissions),
      t.db.update(puzzleSubmissions).set({ status: "accepted" }),
      t.db.delete(puzzleSubmissions),
    ])
      expect(await expectPgError(query)).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("can run the daily jobs", async () => {
    const report = await runDailyJobs(t.db, NOW);
    expect(report.tomorrow.ready).toBe(false); // only today is seeded
  });

  it("can send feedback but never read or change it", async () => {
    const sent = await handleFeedback(feedbackForm(), {
      db: t.db,
      playerId: ALICE,
      ipHash: "hashed-ip",
      limiter: new PostgresRateLimiter(t.db, 0),
      now: NOW.getTime(),
      userAgent: null,
    });
    expect(sent.status).toBe("sent");
    for (const query of [
      t.db.select().from(feedback),
      t.db.update(feedback).set({ status: "done" }),
      t.db.delete(feedback),
    ])
      expect(await expectPgError(query)).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("can never change puzzles, answers, model runs or daily sets", async () => {
    const refused = [
      t.db.update(puzzles).set({ answerKey: "C" }),
      t.db.update(modelRuns).set({ rawResponse: "edited" }),
      t.db.delete(modelRuns),
      t.db.update(dailySets).set({ botPar: 0 }),
      t.db.insert(dailySets).values({
        puzzleDay: "2026-12-08",
        gameNumber: 999,
        bossModelId: SEED_MODEL_ID,
      }),
      t.db.update(submissions).set({ isCorrect: true }),
      t.db.delete(submissions),
      t.db.update(modelResults).set({ correct: 0 }),
      t.db.execute(sql`update pilot_sessions set player_id = null`),
      t.db.execute(sql`delete from players`),
      t.db.execute(sql`truncate counters`),
    ];
    for (const query of refused)
      expect(await expectPgError(query)).toBe(INSUFFICIENT_PRIVILEGE);
  });
});

describe("witcheck_app grants", () => {
  it("cap statement and idle-in-transaction time for the app role", async () => {
    await t.client.exec("RESET ROLE");
    const { rows } = await t.client.query<{ config: string[] }>(
      "select rolconfig as config from pg_roles where rolname = $1",
      [ROLE],
    );
    expect(rows[0]!.config).toEqual(
      expect.arrayContaining([
        "statement_timeout=5s",
        "idle_in_transaction_session_timeout=15s",
      ]),
    );
  });

  it("match APP_ACCESS for every table, with one policy per command", async () => {
    await t.client.exec("RESET ROLE");
    const { rows: tables } = await t.client.query<{ name: string }>(
      `select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' order by 1`,
    );
    expect(tables.map((r) => r.name)).toEqual(Object.keys(APP_ACCESS).sort());

    for (const { name } of tables) {
      const granted: Command[] = [];
      for (const command of ["SELECT", "INSERT", "UPDATE", "DELETE"] as const) {
        const { rows } = await t.client.query<{ ok: boolean }>(
          command === "UPDATE"
            ? `select has_any_column_privilege($1, $2, 'UPDATE') as ok`
            : `select has_table_privilege($1, $2, $3) as ok`,
          command === "UPDATE"
            ? [ROLE, `public.${name}`]
            : [ROLE, `public.${name}`, command],
        );
        if (rows[0]!.ok) granted.push(command);
      }
      expect(granted, name).toEqual(APP_ACCESS[name]);

      const { rows: policies } = await t.client.query<{ cmd: string }>(
        `select cmd from pg_policies
         where schemaname = 'public' and tablename = $1 and $2 = any(roles)
         order by cmd`,
        [name, ROLE],
      );
      expect(policies.map((p) => p.cmd).sort(), name).toEqual(
        [...APP_ACCESS[name]!].sort(),
      );
    }
  });

  it("is not a login role until someone gives it one by hand", async () => {
    const { rows } = await t.client.query<{ rolcanlogin: boolean }>(
      `select rolcanlogin from pg_roles where rolname = $1`,
      [ROLE],
    );
    expect(rows[0]!.rolcanlogin).toBe(false);
  });
});
