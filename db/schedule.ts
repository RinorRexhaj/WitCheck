/**
 * Builds one day's daily set from unused approved puzzles, then from puzzles
 * whose earlier days ended unplayed (`pnpm daily:schedule`). With `fakeRuns`, also inserts clearly marked fake boss
 * runs so par and reveals work end to end in development (DECISIONS.md,
 * 2026-12-07); the caller must check the database is development or test.
 */
import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  like,
  ne,
  not,
  or,
  sql,
} from "drizzle-orm";

import {
  ROUNDS_PER_DAY,
  SOLE_BOSS,
  type ModelTier,
  type RoundType,
} from "@/lib/game";
import { Rng } from "@/lib/puzzles/random";
import { botPar, isWinnable } from "@/lib/scoring";
import {
  daysBetween,
  parsePuzzleDay,
  puzzleDay,
  startOfPuzzleDay,
  type PuzzleDay,
} from "@/lib/time";

import {
  counters,
  dailyCountedIps,
  dailyPlayerResults,
  dailySetRounds,
  dailySets,
  modelResults,
  modelRuns,
  models,
  pilotSessionPuzzles,
  pilotSessions,
  puzzles,
  shares,
  submissions,
} from "./schema";
import { SEED_MODEL_ID } from "./seed-data";
import type { Database, Transaction } from "./types";

/** Game numbers count days from this epoch (same as the seed). */
export const GAME_NUMBER_EPOCH = parsePuzzleDay("2026-01-01")!;

/** The types rounds 1–3 come from; a different one sits out each day. */
export const CLASSIC_ROUNDS: readonly RoundType[] = [
  "physics",
  "altered_classic",
  "shell_game",
  "grid_rule",
];

/**
 * Days between two uses of a puzzle whose earlier day nobody played
 * (DECISIONS.md, 2026-12-15). The trigger in migration 0015 enforces the same
 * number: change both together.
 */
export const REUSE_COOLDOWN_DAYS = 14;

export const FAKE_RUN_MARKER = "[FAKE RUN – dev only]";
export const FAKE_PROVIDER = "fake";
/** Chance a fake boss solves a puzzle, per tier: weaker bosses miss more. */
const FAKE_SOLVE_RATE: Record<ModelTier, number> = {
  lightweight: 0.35,
  balanced: 0.5,
  flagship: 0.65,
};

/** The weekly ladder (PRODUCT.md): Mon–Tue lightweight, Wed–Fri balanced, Sat–Sun flagship. */
export function ladderTier(day: PuzzleDay): ModelTier {
  const weekday = startOfPuzzleDay(day).getUTCDay(); // 0 = Sunday
  if (weekday === 1 || weekday === 2) return "lightweight";
  if (weekday >= 3 && weekday <= 5) return "balanced";
  return "flagship";
}

/**
 * A day's five round types (DECISIONS.md, 2026-12-17): three of the classic
 * types, then two visual puzzles, the last for double points.
 */
export function dayRoundTypes(gameNumber: number): RoundType[] {
  const out = gameNumber % CLASSIC_ROUNDS.length;
  return [
    ...CLASSIC_ROUNDS.filter((_, index) => index !== out),
    "visual",
    "visual",
  ];
}

/**
 * A visual puzzle is only scheduled once the boss has tried it at least this
 * often and got it right at most half the time. Without hard rounds the par is
 * 6 and nobody can win. The rules page says the puzzles are chosen this way.
 */
export const VISUAL_MIN_GRADED = 3;

/** A puzzle's kind, from its slug: `visual-apple-0005` → `visual-apple`. */
const kindOf = (slug: string) => slug.replace(/-\d+$/, "");

/** Whether a puzzle was shown in a pilot session that counts. */
export const shownInPilot = sql`exists (
  select 1 from ${pilotSessionPuzzles}
  join ${pilotSessions} on ${pilotSessions.id} = ${pilotSessionPuzzles.sessionId}
  where ${pilotSessionPuzzles.puzzleId} = ${puzzles.id}
    and ${pilotSessions.excludedAt} is null
)`;

export const fakeModelId = (tier: ModelTier) => `fake-${tier}`;

export type ScheduleOptions = {
  day: PuzzleDay;
  /** Exact model ID. Omitted: the sole boss, or a model of that weekday's ladder tier. */
  bossModelId?: string;
  /** Insert this many fake runs per puzzle for a fake boss of that day's tier. */
  fakeRuns?: number;
  /** Publish at the start of the day (otherwise left unpublished). */
  publish: boolean;
  /** Replace a day that holds only the fake seed set (development only). */
  replaceSeed?: boolean;
  /**
   * A planned day's five puzzles, in order (puzzles/rotation.json), instead
   * of picking them here. They must still be approved and unused, round 5 must
   * be a hard visual one, and the day must be winnable.
   */
  slugs?: readonly string[];
  /** Today in UTC (the server clock unless a test sets it). */
  today?: PuzzleDay;
  /** The one boss for every day, or null for the weekly ladder (tests only). */
  soleBoss?: typeof SOLE_BOSS;
};

export type ScheduleSummary = {
  day: PuzzleDay;
  gameNumber: number;
  bossModelId: string;
  rounds: {
    round: number;
    roundType: RoundType;
    slug: string | null;
    /** True when the puzzle was on an earlier day that nobody played. */
    reused: boolean;
  }[];
  botPar: number | null;
  fakeRuns: number;
  published: boolean;
};

function daySeed(day: PuzzleDay, salt: string): number {
  let hash = 2166136261;
  for (const char of `${day}/${salt}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

async function pickBoss(
  tx: Transaction,
  day: PuzzleDay,
  options: ScheduleOptions,
): Promise<string> {
  const soleBoss =
    options.soleBoss === undefined ? SOLE_BOSS : options.soleBoss;
  const tier = soleBoss?.tier ?? ladderTier(day);
  if (options.fakeRuns) {
    if (options.bossModelId)
      throw new Error("--boss cannot be combined with fake runs.");
    const modelId = fakeModelId(tier);
    await tx
      .insert(models)
      .values({
        modelId,
        provider: FAKE_PROVIDER,
        displayName: `[FAKE ${tier.toUpperCase()} BOSS]`,
        tier,
      })
      .onConflictDoNothing();
    return modelId;
  }
  const named = options.bossModelId ?? soleBoss?.modelId;
  if (named) {
    const [model] = await tx
      .select({ modelId: models.modelId })
      .from(models)
      .where(eq(models.modelId, named));
    if (!model)
      throw new Error(
        options.bossModelId
          ? `Unknown model ${named}.`
          : `${named} has no results in this database yet: run pnpm eval:import, or pass --boss or --fake-runs.`,
      );
    return model.modelId;
  }
  const candidates = await tx
    .select({ modelId: models.modelId })
    .from(models)
    .where(and(eq(models.tier, tier), ne(models.provider, FAKE_PROVIDER)))
    .orderBy(asc(models.modelId));
  if (candidates.length === 0)
    throw new Error(
      `No ${tier} model in the models table for ${day}; pass --boss or --fake-runs.`,
    );
  return candidates[daysBetween(GAME_NUMBER_EPOCH, day) % candidates.length]!
    .modelId;
}

/**
 * Removes a fake seed day and everything played on it, including its shares,
 * per-IP counts and day counters; the all-time counters lose that day's share
 * (review L9). Development and test databases only.
 */
async function clearSeedDay(tx: Transaction, day: PuzzleDay): Promise<void> {
  const dayKey = (suffix: string) => `day:${day}:${suffix}`;
  for (const [total, suffix] of [
    ["answers:correct", "correct"],
    ["answers:wrong", "wrong"],
    ["days:beat", "days:beat"],
    ["days:lost", "days:lost"],
  ] as const)
    await tx.execute(sql`
      update ${counters} set ${sql.identifier("value")} = greatest(0, ${counters.value} - coalesce(
        (select d.value from ${counters} d where d.key = ${dayKey(suffix)}), 0))
      where ${counters.key} = ${total}`);
  await tx.delete(counters).where(like(counters.key, `day:${day}:%`));
  await tx.delete(dailyCountedIps).where(eq(dailyCountedIps.puzzleDay, day));
  await tx.delete(shares).where(eq(shares.puzzleDay, day));
  await tx
    .delete(dailyPlayerResults)
    .where(eq(dailyPlayerResults.puzzleDay, day));
  await tx.delete(submissions).where(eq(submissions.puzzleDay, day));
  await tx.delete(dailySets).where(eq(dailySets.puzzleDay, day)); // cascades rounds
}

async function insertFakeRuns(
  tx: Transaction,
  day: PuzzleDay,
  bossModelId: string,
  tier: ModelTier,
  picked: { id: string; answerKey: string; options: { key: string }[] }[],
  runsPerPuzzle: number,
): Promise<number> {
  const rng = new Rng(daySeed(day, "fake-runs"));
  const runAt = new Date();
  let inserted = 0;
  for (const puzzle of picked) {
    const wrong = puzzle.options
      .map((o) => o.key)
      .filter((key) => key !== puzzle.answerKey);
    // One favourite wrong answer per puzzle, so there is a modal wrong answer.
    const favourite = rng.pick(wrong);
    const answers = Array.from({ length: runsPerPuzzle }, () =>
      rng.next() < FAKE_SOLVE_RATE[tier]
        ? puzzle.answerKey
        : rng.next() < 0.75
          ? favourite
          : rng.pick(wrong),
    );
    const rows = answers.map((answer, runIndex) => ({
      puzzleId: puzzle.id,
      provider: FAKE_PROVIDER,
      modelId: bossModelId,
      source: "fake" as const,
      modelIdVerified: false,
      settings: {
        reasoning: "default",
        max_tokens: null,
        system_prompt: null,
        fake: true,
      },
      inputHash: "fake",
      batchId: `fake:schedule:${day}`,
      runIndex,
      rawResponse: `${FAKE_RUN_MARKER} Fake reply ${runIndex + 1} of ${runsPerPuzzle}, generated for development. No model was called.\n\nFinal answer: ${answer}`,
      parsedAnswer: answer,
      parseStatus: "parsed" as const,
      isCorrect: answer === puzzle.answerKey,
      inputTokens: null,
      outputTokens: null,
      runAt,
    }));
    const done = await tx
      .insert(modelRuns)
      .values(rows)
      .onConflictDoNothing()
      .returning({ id: modelRuns.id });
    inserted += done.length;
  }
  return inserted;
}

/** Recomputes model_results for the boss from all its runs on these puzzles. */
async function aggregate(
  tx: Transaction,
  bossModelId: string,
  puzzleIds: string[],
): Promise<void> {
  const runs = await tx
    .select({
      puzzleId: modelRuns.puzzleId,
      parseStatus: modelRuns.parseStatus,
      isCorrect: modelRuns.isCorrect,
      parsedAnswer: modelRuns.parsedAnswer,
    })
    .from(modelRuns)
    .where(
      and(
        eq(modelRuns.modelId, bossModelId),
        inArray(modelRuns.puzzleId, puzzleIds),
      ),
    );
  for (const puzzleId of puzzleIds) {
    const rows = runs.filter((r) => r.puzzleId === puzzleId);
    if (rows.length === 0) continue;
    const counts = new Map<string, number>();
    for (const r of rows)
      if (r.isCorrect === false)
        counts.set(r.parsedAnswer!, (counts.get(r.parsedAnswer!) ?? 0) + 1);
    const top = Math.max(0, ...counts.values());
    const modal =
      [...counts.entries()]
        .filter(([, c]) => c === top)
        .map(([a]) => a)
        .sort()[0] ?? null;
    const values = {
      runs: rows.length,
      correct: rows.filter((r) => r.isCorrect === true).length,
      unparseable: rows.filter((r) => r.parseStatus === "unparseable").length,
      refused: rows.filter((r) => r.parseStatus === "refused").length,
      modalWrongAnswer: modal,
      updatedAt: new Date(),
    };
    await tx
      .insert(modelResults)
      .values({ puzzleId, modelId: bossModelId, ...values })
      .onConflictDoUpdate({
        target: [modelResults.puzzleId, modelResults.modelId],
        set: values,
      });
  }
}

export async function scheduleDay(
  db: Database,
  options: ScheduleOptions,
): Promise<ScheduleSummary> {
  const { day, today = puzzleDay() } = options;
  const gameNumber = daysBetween(GAME_NUMBER_EPOCH, day);
  if (gameNumber < 0)
    throw new Error(`Days start at ${GAME_NUMBER_EPOCH}; got ${day}.`);
  if (options.fakeRuns !== undefined && options.fakeRuns < 1)
    throw new Error("Fake runs must be at least 1.");

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ bossModelId: dailySets.bossModelId })
      .from(dailySets)
      .where(eq(dailySets.puzzleDay, day));
    if (existing) {
      if (!(options.replaceSeed && existing.bossModelId === SEED_MODEL_ID))
        throw new Error(
          existing.bossModelId === SEED_MODEL_ID
            ? `${day} holds the fake seed set; pass --replace-seed to replace it.`
            : `${day} is already scheduled; not overwriting it.`,
        );
      await clearSeedDay(tx, day);
    }

    const bossModelId = await pickBoss(tx, day, options);
    const [boss] = await tx
      .select({ tier: models.tier })
      .from(models)
      .where(eq(models.modelId, bossModelId));

    const { slugs } = options;
    let roundTypes = dayRoundTypes(gameNumber);
    if (slugs) {
      if (slugs.length !== ROUNDS_PER_DAY)
        throw new Error(`A day has ${ROUNDS_PER_DAY} puzzles.`);
      const planned = await tx
        .select({ slug: puzzles.slug, roundType: puzzles.roundType })
        .from(puzzles)
        .where(inArray(puzzles.slug, [...slugs]));
      roundTypes = slugs.map((slug) => {
        const found = planned.find((p) => p.slug === slug);
        if (!found) throw new Error(`Puzzle ${slug} is not in the database.`);
        return found.roundType;
      });
      if (roundTypes.at(-1) !== "visual")
        throw new Error("The last round must be a visual puzzle.");
    }
    const picked: {
      id: string;
      slug: string | null;
      roundType: RoundType;
      answerKey: string;
      options: { key: string }[];
      reused: boolean;
    }[] = [];
    for (const [index, roundType] of roundTypes.entries()) {
      const slug = slugs?.[index];
      const last = index === roundTypes.length - 1;
      const exclude = picked.map((p) => p.id);
      const visual = roundType === "visual";
      // Never two of the same kind of visual puzzle in a day.
      const kinds = visual
        ? picked.flatMap((p) =>
            p.roundType === "visual" && p.slug ? [kindOf(p.slug)] : [],
          )
        : [];
      // Unused approved puzzles first, then puzzles whose every earlier day is
      // over, unplayed and long enough ago; each in a day-seeded order (md5 of
      // day and id). Seed placeholders have no slug and never come back.
      const onAnyDay = sql`exists (
        select 1 from daily_set_rounds used where used.puzzle_id = ${puzzles.id}
      )`;
      const blockedByADay = sql`exists (
        select 1 from daily_set_rounds used
        where used.puzzle_id = ${puzzles.id}
          and (
            used.puzzle_day >= ${today}::date
            or abs(used.puzzle_day - ${day}::date) < ${REUSE_COOLDOWN_DAYS}::int
            or public.day_was_played(used.puzzle_day)
          )
      )`;
      const [puzzle] = await tx
        .select({
          id: puzzles.id,
          slug: puzzles.slug,
          roundType: puzzles.roundType,
          answerKey: puzzles.answerKey,
          options: puzzles.options,
          reused: sql<boolean>`${puzzles.status} = 'published'`,
        })
        .from(puzzles)
        .where(
          and(
            eq(puzzles.roundType, roundType),
            slug ? eq(puzzles.slug, slug) : undefined,
            or(
              and(eq(puzzles.status, "approved"), not(onAnyDay)),
              and(
                eq(puzzles.status, "published"),
                isNotNull(puzzles.slug),
                onAnyDay,
                not(blockedByADay),
              ),
            ),
            // Testers have seen pilot puzzles, and a scheduled puzzle ends
            // up in the public archive: skip any shown in a pilot session
            // that counts (excluded test sessions don't). DECISIONS
            // 2026-12-12.
            not(shownInPilot),
            // Fake runs are made after the puzzles are picked.
            visual && !options.fakeRuns && (!slug || last)
              ? sql`exists (
                  select 1 from ${modelResults} hard
                  where hard.puzzle_id = ${puzzles.id}
                    and hard.model_id = ${bossModelId}
                    and hard.runs - hard.unparseable - hard.refused >= ${VISUAL_MIN_GRADED}::int
                    and hard.correct * 2 <= hard.runs - hard.unparseable - hard.refused
                )`
              : undefined,
            kinds.length
              ? sql`regexp_replace(${puzzles.slug}, '-[0-9]+$', '') not in (${sql.join(
                  kinds.map((kind) => sql`${kind}`),
                  sql`, `,
                )})`
              : undefined,
            exclude.length
              ? sql`${puzzles.id} not in (${sql.join(
                  exclude.map((id) => sql`${id}::uuid`),
                  sql`, `,
                )})`
              : undefined,
          ),
        )
        .orderBy(
          sql`${puzzles.status} = 'published'`,
          // Puzzles the boss has answered first: one without results (a
          // reworded one, say) would leave the whole day without a par.
          sql`not exists (
            select 1 from ${modelResults} tried
            where tried.puzzle_id = ${puzzles.id}
              and tried.model_id = ${bossModelId}
              and tried.runs - tried.unparseable - tried.refused > 0
          )`,
          sql`md5(${day} || ${puzzles.id}::text)`,
        )
        .limit(1);
      if (!puzzle && slug)
        throw new Error(
          `${slug} can't be used on ${day}: it must be approved, unused and not shown in the pilot${last ? ", and right in at most half of the boss's runs" : ""}.`,
        );
      if (!puzzle)
        throw new Error(
          `No unused approved ${roundType} puzzle left (${visual ? `it needs at least ${VISUAL_MIN_GRADED} graded runs by ${bossModelId}, right in at most half of them, and another kind than the day's other one; ` : ""}puzzles shown in the pilot are skipped; one from a day nobody played can return ${REUSE_COOLDOWN_DAYS} days later).`,
        );
      picked.push(puzzle);
    }

    let fakeRuns = 0;
    if (options.fakeRuns) {
      fakeRuns = await insertFakeRuns(
        tx,
        day,
        bossModelId,
        boss!.tier,
        picked,
        options.fakeRuns,
      );
    }
    // Real bosses keep model_results as the pipeline wrote them.
    if (options.fakeRuns)
      await aggregate(
        tx,
        bossModelId,
        picked.map((p) => p.id),
      );

    const results = await tx
      .select({
        puzzleId: modelResults.puzzleId,
        runs: modelResults.runs,
        correct: modelResults.correct,
        unparseable: modelResults.unparseable,
        refused: modelResults.refused,
      })
      .from(modelResults)
      .where(
        and(
          eq(modelResults.modelId, bossModelId),
          inArray(
            modelResults.puzzleId,
            picked.map((p) => p.id),
          ),
        ),
      );
    const par = botPar(
      picked.flatMap((p, index) => {
        const r = results.find((x) => x.puzzleId === p.id);
        return r ? [{ round: index + 1, ...r }] : [];
      }),
    );
    const storedPar = par.incomplete ? null : par.par;
    // Saved days are never rebuilt, so stop before anything is stored.
    if (!options.fakeRuns && storedPar !== null && !isWinnable(storedPar))
      throw new Error(
        `Not scheduling ${day}: its par would be ${storedPar}, so nobody could win.`,
      );
    if (options.publish && storedPar === null)
      throw new Error(
        `Not publishing ${day}: ${bossModelId} has no results for every round, so there is no par. Schedule it unpublished, import the results, then run pnpm daily:set-par --date ${day} --publish.`,
      );

    await tx.insert(dailySets).values({
      puzzleDay: day,
      gameNumber,
      bossModelId,
      botPar: storedPar,
      publishedAt: options.publish ? startOfPuzzleDay(day) : null,
    });
    await tx.insert(dailySetRounds).values(
      picked.map((p, index) => ({
        puzzleDay: day,
        round: index + 1,
        puzzleId: p.id,
      })),
    );
    await tx
      .update(puzzles)
      .set({ status: "published" })
      .where(
        inArray(
          puzzles.id,
          picked.map((p) => p.id),
        ),
      );

    return {
      day,
      gameNumber,
      bossModelId,
      rounds: picked.map((p, index) => ({
        round: index + 1,
        roundType: p.roundType,
        slug: p.slug,
        reused: p.reused,
      })),
      botPar: storedPar,
      fakeRuns,
      published: options.publish,
    };
  });
}
