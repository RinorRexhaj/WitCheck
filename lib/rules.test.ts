import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SEED_MODEL_ID, seedDay } from "@/db/seed-data";
import { createTestDb, type TestDb } from "@/db/test/pglite";
import { parsePuzzleDay } from "@/lib/time";

import {
  loadBossHistory,
  loadTodayRules,
  summarizeRuns,
  type RunMeta,
} from "./rules";

const DAY = parsePuzzleDay("2026-12-07")!;
const NOW = new Date("2026-12-07T12:00:00.000Z");

const run = (overrides: Partial<RunMeta>): RunMeta => ({
  puzzleId: "p1",
  source: "api_batch",
  modelIdVerified: true,
  settings: { reasoning: "default", max_tokens: 4096, system_prompt: null },
  runAt: new Date("2026-12-01T10:00:00.000Z"),
  ...overrides,
});

describe("summarizeRuns", () => {
  it("summarises sources, settings, counts and dates", () => {
    const summary = summarizeRuns([
      run({}),
      run({ runAt: new Date("2026-12-03T10:00:00.000Z") }),
      run({ puzzleId: "p2" }),
      run({
        puzzleId: "p2",
        source: "manual_chat",
        modelIdVerified: false,
        settings: {
          reasoning: "app default",
          max_tokens: null,
          system_prompt: "app default (unknown)",
          app: "claude.ai",
          model_shown: "Opus 5.5",
          model_id_shown: null,
        },
      }),
    ]);
    expect(summary).toEqual({
      totalRuns: 4,
      sources: ["api_batch", "manual_chat"],
      allVerified: false,
      settings: {
        reasoning: ["app default", "default"],
        maxTokens: ["4096", "no limit set"],
        systemPrompt: ["app default (unknown)", "none"],
        apps: ["claude.ai"],
        modelShown: ["Opus 5.5"],
        modelIdShown: ["not recorded"],
      },
      runsPerPuzzle: { min: 2, max: 2 },
      firstRunAt: "2026-12-01T10:00:00.000Z",
      lastRunAt: "2026-12-03T10:00:00.000Z",
    });
  });

  it("handles a boss with no runs yet", () => {
    expect(summarizeRuns([])).toMatchObject({
      totalRuns: 0,
      allVerified: false,
      runsPerPuzzle: null,
      firstRunAt: null,
    });
  });
});

describe("loaders", () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await createTestDb();
    await seedDay(t.db, DAY, new Date("2026-12-06T00:00:00.000Z"));
  });
  afterEach(async () => {
    await t.close();
  });

  it("describe how today's boss was run, without answers", async () => {
    const rules = await loadTodayRules(t.db, DAY, NOW);
    expect(rules).toMatchObject({
      gameNumber: 340,
      boss: { modelId: SEED_MODEL_ID, provider: "fake" },
      runs: {
        totalRuns: 15,
        sources: ["fake"],
        runsPerPuzzle: { min: 3, max: 3 },
      },
    });
    expect(JSON.stringify(rules)).not.toMatch(
      /rawResponse|parsedAnswer|isCorrect|answerKey|correct"/,
    );
    expect(
      await loadTodayRules(t.db, parsePuzzleDay("2026-12-08")!, NOW),
    ).toBeNull();
  });

  it("list past bosses up to today", async () => {
    await seedDay(t.db, parsePuzzleDay("2026-12-08")!, NOW); // tomorrow: hidden
    expect(await loadBossHistory(t.db, DAY, NOW)).toEqual([
      {
        modelId: SEED_MODEL_ID,
        displayName: "[FAKE BOSS]",
        provider: "fake",
        tier: "flagship",
        days: 1,
        firstDay: DAY,
        lastDay: DAY,
        sources: ["fake"],
      },
    ]);
  });
});
