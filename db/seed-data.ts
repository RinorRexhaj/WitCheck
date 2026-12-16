/**
 * Fake development data: one daily set with five placeholder puzzles and fake
 * model results, so the app shell renders end to end. Clearly fake, and never
 * for production (see `assertSeedAllowed`).
 */
import { eq, sql } from "drizzle-orm";

import { botPar } from "@/lib/scoring";
import {
  DAY_MS,
  daysBetween,
  parsePuzzleDay,
  startOfPuzzleDay,
  type PuzzleDay,
} from "@/lib/time";

import {
  dailySetRounds,
  dailySets,
  modelResults,
  modelRuns,
  models,
  players,
  puzzles,
  submissions,
  type RoundType,
} from "./schema";
import type { Database } from "./types";
import { uuidV5 } from "./uuid";

export const SEED_MODEL_ID = "fake-boss-model";
export const SEED_SOURCE_NOTE = "FAKE SEED DATA — never production";
/** Marker in every fake raw response; tests assert it never reaches a page before submission. */
export const SEED_RAW_RESPONSE_SENTINEL = "FAKE-RAW-RESPONSE";
export const SEED_RUNS_PER_PUZZLE = 3;

const SEED_NAMESPACE = "3f0b7c52-6a4e-4a43-9d1e-6c2b1f0e8a11";
const GAME_NUMBER_EPOCH = parsePuzzleDay("2026-01-01")!;
const OPTION_KEYS = ["A", "B", "C"] as const;

type SeedRound = {
  roundType: RoundType;
  label: string;
  answerKey: (typeof OPTION_KEYS)[number];
  /** Whether the fake boss solves this round (all runs correct) or fails it. */
  botSolves: boolean;
};

const SEED_ROUNDS: readonly SeedRound[] = [
  {
    roundType: "physics",
    label: "Intuitive physics",
    answerKey: "B",
    botSolves: false,
  },
  {
    roundType: "altered_classic",
    label: "Altered classic",
    answerKey: "A",
    botSolves: false,
  },
  {
    roundType: "shell_game",
    label: "Shell game",
    answerKey: "C",
    botSolves: true,
  },
  {
    roundType: "grid_rule",
    label: "Grid rule",
    answerKey: "B",
    botSolves: true,
  },
  {
    roundType: "predict_bot",
    label: "Predict the bot",
    answerKey: "A",
    botSolves: false,
  },
];

/** The fake boss's par under the scoring rule (lib/scoring). */
export const SEED_BOT_PAR = botPar(
  SEED_ROUNDS.map((r, index) => ({
    round: index + 1,
    runs: SEED_RUNS_PER_PUZZLE,
    correct: r.botSolves ? SEED_RUNS_PER_PUZZLE : 0,
  })),
).par;

/** Valid placeholder assets per round type (lib/puzzles/assets.ts). */
export const SEED_ASSETS: Record<RoundType, Record<string, unknown>> = {
  physics: {
    kind: "svg",
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 210"><rect x="10" y="10" width="310" height="190" fill="none" stroke="currentColor" stroke-dasharray="6 4"/></svg>',
    alt: "[PLACEHOLDER] Diagram",
  },
  altered_classic: { kind: "none" },
  shell_game: {
    kind: "shell",
    cups: 3,
    start: 1,
    swaps: [
      [0, 1],
      [1, 2],
      [0, 2],
    ],
    trayRotation: "none",
  },
  grid_rule: {
    kind: "grids",
    examples: [
      {
        input: [
          [1, 0],
          [0, 0],
        ],
        output: [
          [0, 0],
          [1, 0],
        ],
      },
      {
        input: [
          [0, 2],
          [0, 0],
        ],
        output: [
          [0, 0],
          [0, 2],
        ],
      },
    ],
    test: [
      [3, 0],
      [0, 0],
    ],
    optionGrids: {
      A: [
        [3, 0],
        [0, 0],
      ],
      B: [
        [0, 0],
        [3, 0],
      ],
      C: [
        [0, 3],
        [0, 0],
      ],
    },
  },
  visual: {
    kind: "svg",
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><circle cx="50" cy="30" r="20"/></svg>',
    alt: "[PLACEHOLDER] A circle",
    paper: true,
  },
  predict_bot: { kind: "none" },
};

export type SeedSummary = {
  day: PuzzleDay;
  gameNumber: number;
  puzzles: number;
  runs: number;
};

type SeedEnv = Record<string, string | undefined>;

/**
 * Throws when the script itself runs in production mode. Which database it
 * may write to is decided by that database's own marker (db/environment.ts).
 */
export function assertSeedAllowed(env: SeedEnv): void {
  if (env.NODE_ENV === "production") {
    throw new Error("Refusing to seed: NODE_ENV is production.");
  }
}

function seedId(day: PuzzleDay, ...parts: (string | number)[]): string {
  return uuidV5([day, ...parts].join("/"), SEED_NAMESPACE);
}

/**
 * Inserts the fake daily set for `day`. Idempotent: IDs are derived from the
 * day, and every insert is `ON CONFLICT DO NOTHING`, so model runs are never
 * updated (they are immutable).
 */
export async function seedDay(
  db: Database,
  day: PuzzleDay,
  now: Date = new Date(),
  /** Add one fake player's answer, so a finished day counts as played. */
  played = false,
): Promise<SeedSummary> {
  const gameNumber = daysBetween(GAME_NUMBER_EPOCH, day);
  if (gameNumber < 0) {
    throw new Error(`Seed days start at ${GAME_NUMBER_EPOCH}; got ${day}.`);
  }

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ bossModelId: dailySets.bossModelId })
      .from(dailySets)
      .where(eq(dailySets.puzzleDay, day));
    if (existing && existing.bossModelId !== SEED_MODEL_ID) {
      throw new Error(
        `A real daily set already exists for ${day}; not seeding over it.`,
      );
    }

    await tx
      .insert(models)
      .values({
        modelId: SEED_MODEL_ID,
        provider: "fake",
        displayName: "[FAKE BOSS]",
        tier: "flagship",
      })
      .onConflictDoNothing();

    const rounds = SEED_ROUNDS.map((round, index) => ({
      ...round,
      number: index + 1,
      puzzleId: seedId(day, "round", index + 1, "puzzle"),
    }));

    await tx
      .insert(puzzles)
      .values(
        rounds.map((round) => ({
          id: round.puzzleId,
          roundType: round.roundType,
          prompt: `[PLACEHOLDER] Round ${round.number} · ${round.label} prompt`,
          options: OPTION_KEYS.map((key) => ({
            key,
            label: `[PLACEHOLDER] ${round.label} option ${key}`,
          })),
          answerKey: round.answerKey,
          assets: SEED_ASSETS[round.roundType],
          generator: { fake: true, seed: `${day}/round/${round.number}` },
          sourceNote: SEED_SOURCE_NOTE,
          // Round 2 shows how a player's suggestion is credited after the
          // reveal (no author: fake data never affects counting).
          credit: round.number === 2 ? "[FAKE PLAYER]" : null,
          status: "published" as const,
        })),
      )
      // Puzzles are editable (unlike model runs): keep seed assets current.
      .onConflictDoUpdate({
        target: puzzles.id,
        set: { assets: sql`excluded.assets`, credit: sql`excluded.credit` },
      });

    await tx
      .insert(dailySets)
      .values({
        puzzleDay: day,
        gameNumber,
        bossModelId: SEED_MODEL_ID,
        botPar: SEED_BOT_PAR,
        publishedAt: now,
      })
      .onConflictDoNothing();

    await tx
      .insert(dailySetRounds)
      .values(
        rounds.map((round) => ({
          puzzleDay: day,
          round: round.number,
          puzzleId: round.puzzleId,
        })),
      )
      .onConflictDoNothing();

    if (played) {
      const playerId = seedId(day, "player");
      await tx.insert(players).values({ id: playerId }).onConflictDoNothing();
      await tx
        .insert(submissions)
        .values({
          playerId,
          puzzleDay: day,
          round: 1,
          choice: rounds[0]!.answerKey,
          isCorrect: true,
          createdAt: new Date(startOfPuzzleDay(day).getTime() + DAY_MS / 2),
        })
        .onConflictDoNothing();
    }

    const runs = rounds.flatMap((round) => {
      const wrongKey = OPTION_KEYS.find((key) => key !== round.answerKey)!;
      const answer = round.botSolves ? round.answerKey : wrongKey;
      return Array.from({ length: SEED_RUNS_PER_PUZZLE }, (_, runIndex) => ({
        id: seedId(day, "round", round.number, "run", runIndex),
        puzzleId: round.puzzleId,
        provider: "fake",
        modelId: SEED_MODEL_ID,
        source: "fake" as const,
        modelIdVerified: false,
        settings: { reasoning: "default", max_tokens: 0, system_prompt: null },
        inputHash: "fake",
        batchId: `fake-batch-${day}`,
        runIndex,
        rawResponse: `${SEED_RAW_RESPONSE_SENTINEL} [PLACEHOLDER] run ${runIndex + 1} of ${SEED_RUNS_PER_PUZZLE} for round ${round.number}. Final answer: ${answer}`,
        parsedAnswer: answer,
        parseStatus: "parsed" as const,
        isCorrect: answer === round.answerKey,
        inputTokens: 0,
        outputTokens: 0,
        runAt: now,
      }));
    });
    await tx.insert(modelRuns).values(runs).onConflictDoNothing();

    await tx
      .insert(modelResults)
      .values(
        rounds.map((round) => ({
          puzzleId: round.puzzleId,
          modelId: SEED_MODEL_ID,
          runs: SEED_RUNS_PER_PUZZLE,
          correct: round.botSolves ? SEED_RUNS_PER_PUZZLE : 0,
          unparseable: 0,
          modalWrongAnswer: round.botSolves
            ? null
            : OPTION_KEYS.find((key) => key !== round.answerKey)!,
        })),
      )
      .onConflictDoNothing();
  });

  return {
    day,
    gameNumber,
    puzzles: SEED_ROUNDS.length,
    runs: SEED_ROUNDS.length * SEED_RUNS_PER_PUZZLE,
  };
}
