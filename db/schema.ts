/**
 * Database schema (Postgres). Source of truth for the migrations in
 * `db/migrations` (generate with `pnpm db:generate`).
 *
 * - Every table has row-level security enabled with no policies. Supabase
 *   exposes the `public` schema through its Data API with a public key; RLS
 *   without policies denies that path. The app connects as the table owner,
 *   which bypasses RLS.
 * - Enum-like columns are text + CHECK, so values can evolve without enum
 *   migrations.
 * - Timestamps are `timestamptz`; puzzle days are `date` (a UTC calendar day),
 *   read as `YYYY-MM-DD` strings. Never use `CURRENT_DATE`: the app computes
 *   the day (lib/time).
 * - `model_runs` is append-only; a trigger in `0001_integrity.sql` rejects
 *   UPDATE, DELETE and TRUNCATE (CLAUDE.md rule 3).
 */
import { sql, type SQL } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import {
  MODEL_TIERS,
  ROUND_TYPES,
  ROUNDS_PER_DAY,
  FEEDBACK_KINDS,
  FEEDBACK_STATUSES,
  SUGGESTION_KINDS,
  SUGGESTION_STATUSES,
  type ModelTier,
  type RoundType,
} from "../lib/game";

export {
  MODEL_TIERS,
  ROUND_TYPES,
  ROUNDS_PER_DAY,
  type ModelTier,
  type RoundType,
};

export const PUZZLE_STATUSES = [
  "draft",
  "approved",
  "published",
  "retired",
] as const;
export type PuzzleStatus = (typeof PUZZLE_STATUSES)[number];

/** A refusal is recorded as such, never counted as a wrong answer. */
export const PARSE_STATUSES = ["parsed", "unparseable", "refused"] as const;
export type ParseStatus = (typeof PARSE_STATUSES)[number];

/**
 * Where a model run came from: the Batch API pipeline, manual testing in a
 * chat app (DECISIONS 2026-12-07), or fake seed data.
 */
export const RUN_SOURCES = ["api_batch", "manual_chat", "fake"] as const;
export type RunSource = (typeof RUN_SOURCES)[number];

export type PuzzleOption = { key: string; label: string };

/**
 * How a model was run. Written by the pipeline (snake_case keys). Required
 * keys are enforced by a CHECK constraint; `system_prompt` is `null` when no
 * system prompt was used (the default). Manual chat runs record what the app
 * showed: `max_tokens` is null, `system_prompt` is "app default (unknown)",
 * plus `app`, `model_shown` and `memory`.
 */
export type ModelRunSettings = {
  reasoning: string;
  max_tokens: number | null;
  system_prompt: string | null;
  temperature?: number | null;
  top_p?: number | null;
  [key: string]: unknown;
};

/** `column IN ('a', 'b', …)` for a fixed list of known-safe literals. */
function oneOf(column: AnyPgColumn, values: readonly string[]): SQL {
  for (const value of values) {
    if (!/^[a-z_]+$/.test(value)) {
      throw new Error(`unsafe CHECK literal: ${value}`);
    }
  }
  return sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(", "))})`;
}

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

const puzzleDay = (name = "puzzle_day") => date(name, { mode: "string" });

export const models = pgTable(
  "models",
  {
    modelId: text("model_id").primaryKey(), // exact versioned model ID
    provider: text("provider").notNull(),
    displayName: text("display_name").notNull(),
    tier: text("tier", { enum: MODEL_TIERS }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [check("models_tier_check", oneOf(t.tier, MODEL_TIERS))],
).enableRLS();

export const puzzles = pgTable(
  "puzzles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Stable candidate ID from puzzles/candidates (null for seed data). */
    slug: text("slug"),
    roundType: text("round_type", { enum: ROUND_TYPES }).notNull(),
    prompt: text("prompt").notNull(),
    options: jsonb("options").$type<PuzzleOption[]>().notNull(),
    answerKey: text("answer_key").notNull(), // server-only, never sent before submission
    /** Why the answer is correct, checkable by anyone (rule 8). Server-only. */
    answerRule: text("answer_rule"),
    assets: jsonb("assets")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    generator: jsonb("generator").$type<Record<string, unknown>>(),
    sourceNote: text("source_note").notNull(),
    /**
     * For puzzles from a player's suggestion: the credit shown after the
     * round is answered, the suggestion it came from, and its author, whose
     * own game that day doesn't count publicly. Server-only, never in the
     * daily payload.
     */
    credit: text("credit"),
    submissionId: uuid("submission_id").references(
      (): AnyPgColumn => puzzleSubmissions.id,
    ),
    submitterPlayerId: uuid("submitter_player_id").references(
      (): AnyPgColumn => players.id,
    ),
    status: text("status", { enum: PUZZLE_STATUSES })
      .notNull()
      .default("draft"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("puzzles_slug_unique").on(t.slug),
    check("puzzles_round_type_check", oneOf(t.roundType, ROUND_TYPES)),
    check("puzzles_status_check", oneOf(t.status, PUZZLE_STATUSES)),
    check(
      "puzzles_options_array_check",
      sql`jsonb_typeof(${t.options}) = 'array'`,
    ),
    // The answer must be one of the options (CLAUDE.md rule 8).
    check(
      "puzzles_answer_in_options_check",
      sql`${t.options} @> jsonb_build_array(jsonb_build_object('key', ${t.answerKey}))`,
    ),
  ],
).enableRLS();

export const dailySets = pgTable(
  "daily_sets",
  {
    puzzleDay: puzzleDay().primaryKey(),
    gameNumber: integer("game_number").notNull(), // "Turing Trap #N"
    bossModelId: text("boss_model_id")
      .notNull()
      .references(() => models.modelId),
    botPar: integer("bot_par"), // set once (never changed, trigger in 0007); hidden until the player finishes
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("daily_sets_game_number_unique").on(t.gameNumber),
    check("daily_sets_game_number_check", sql`${t.gameNumber} >= 0`),
    check(
      "daily_sets_bot_par_check",
      sql`${t.botPar} is null or ${t.botPar} >= 0`,
    ),
    // A published day always has a par, so every finished player gets a result.
    check(
      "daily_sets_published_needs_par",
      sql`${t.publishedAt} is null or ${t.botPar} is not null`,
    ),
  ],
).enableRLS();

/**
 * Which puzzle plays in which round of a day. A puzzle is used once, unless
 * every earlier day it was on ended unplayed: then it may return after 14
 * days (trigger in migration 0015; DECISIONS.md, 2026-12-15).
 */
export const dailySetRounds = pgTable(
  "daily_set_rounds",
  {
    puzzleDay: puzzleDay()
      .notNull()
      .references(() => dailySets.puzzleDay, { onDelete: "cascade" }),
    round: smallint("round").notNull(),
    puzzleId: uuid("puzzle_id")
      .notNull()
      .references(() => puzzles.id),
  },
  (t) => [
    primaryKey({
      name: "daily_set_rounds_pkey",
      columns: [t.puzzleDay, t.round],
    }),
    index("daily_set_rounds_puzzle_id_idx").on(t.puzzleId),
    check(
      "daily_set_rounds_round_check",
      sql`${t.round} between 1 and ${sql.raw(String(ROUNDS_PER_DAY))}`,
    ),
  ],
).enableRLS();

/** One row per model API call. Immutable (append-only). */
export const modelRuns = pgTable(
  "model_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    puzzleId: uuid("puzzle_id")
      .notNull()
      .references(() => puzzles.id),
    provider: text("provider").notNull(),
    modelId: text("model_id")
      .notNull()
      .references(() => models.modelId),
    source: text("source", { enum: RUN_SOURCES }).notNull(),
    /** False when the exact model ID could not be confirmed (manual chat runs). */
    modelIdVerified: boolean("model_id_verified").notNull(),
    settings: jsonb("settings").$type<ModelRunSettings>().notNull(),
    inputHash: text("input_hash").notNull(),
    batchId: text("batch_id").notNull(),
    runIndex: integer("run_index").notNull(),
    rawResponse: text("raw_response").notNull(),
    parsedAnswer: text("parsed_answer"),
    parseStatus: text("parse_status", { enum: PARSE_STATUSES }).notNull(),
    isCorrect: boolean("is_correct"), // null when unparseable or refused
    /** Null for manual chat runs, where token counts are not available. */
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    runAt: timestamp("run_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("model_runs_puzzle_model_idx").on(t.puzzleId, t.modelId),
    unique("model_runs_batch_run_unique").on(
      t.puzzleId,
      t.modelId,
      t.batchId,
      t.runIndex,
    ),
    check(
      "model_runs_parse_status_check",
      oneOf(t.parseStatus, PARSE_STATUSES),
    ),
    check("model_runs_source_check", oneOf(t.source, RUN_SOURCES)),
    check(
      "model_runs_grade_check",
      sql`(${t.parseStatus} = 'parsed' and ${t.parsedAnswer} is not null and ${t.isCorrect} is not null) or (${t.parseStatus} in ('unparseable', 'refused') and ${t.isCorrect} is null)`,
    ),
    check(
      "model_runs_settings_check",
      sql`jsonb_typeof(${t.settings}) = 'object' and ${t.settings} ?& array['reasoning', 'max_tokens', 'system_prompt']`,
    ),
    check(
      "model_runs_counts_check",
      sql`${t.runIndex} >= 0 and ${t.inputTokens} >= 0 and ${t.outputTokens} >= 0`,
    ),
  ],
).enableRLS();

/** Aggregate per puzzle per model. Pass rate = correct / runs. */
export const modelResults = pgTable(
  "model_results",
  {
    puzzleId: uuid("puzzle_id")
      .notNull()
      .references(() => puzzles.id),
    modelId: text("model_id")
      .notNull()
      .references(() => models.modelId),
    runs: integer("runs").notNull(),
    correct: integer("correct").notNull(),
    unparseable: integer("unparseable").notNull().default(0),
    refused: integer("refused").notNull().default(0),
    modalWrongAnswer: text("modal_wrong_answer"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({
      name: "model_results_pkey",
      columns: [t.puzzleId, t.modelId],
    }),
    check(
      "model_results_counts_check",
      sql`${t.runs} >= 0 and ${t.correct} >= 0 and ${t.unparseable} >= 0 and ${t.refused} >= 0 and ${t.correct} + ${t.unparseable} + ${t.refused} <= ${t.runs}`,
    ),
  ],
).enableRLS();

/** Anonymous players, keyed by the httpOnly cookie ID. Created on first submit. */
export const players = pgTable("players", {
  id: uuid("id").primaryKey(),
  createdAt: createdAt(),
  userId: uuid("user_id"), // later: optional sign-in adopts the anonymous history
  /**
   * When the owner marked this player as a tester (`pnpm testers`). Days that
   * end after the mark don't count as played because of their answers.
   */
  testerAt: timestamp("tester_at", { withTimezone: true }),
}).enableRLS();

/** One answer per player, day and round, enforced by the primary key. */
export const submissions = pgTable(
  "submissions",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id),
    puzzleDay: puzzleDay().notNull(),
    round: smallint("round").notNull(),
    choice: text("choice").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({
      name: "submissions_pkey",
      columns: [t.playerId, t.puzzleDay, t.round],
    }),
    foreignKey({
      name: "submissions_round_fk",
      columns: [t.puzzleDay, t.round],
      foreignColumns: [dailySetRounds.puzzleDay, dailySetRounds.round],
    }),
    index("submissions_puzzle_day_idx").on(t.puzzleDay),
    check(
      "submissions_round_check",
      sql`${t.round} between 1 and ${sql.raw(String(ROUNDS_PER_DAY))}`,
    ),
  ],
).enableRLS();

export const dailyPlayerResults = pgTable(
  "daily_player_results",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id),
    puzzleDay: puzzleDay()
      .notNull()
      .references(() => dailySets.puzzleDay),
    score: integer("score").notNull(),
    botPar: integer("bot_par").notNull(),
    beatBoss: boolean("beat_boss").notNull(),
    /**
     * Whether this game counts toward public tallies (Humans vs AI, the
     * tug-of-war, Slayers): an aged signed cookie, human-speed answers and at
     * most 3 counted games per IP per day (DECISIONS.md, 2026-12-08).
     * Personal results, streaks and records use every game.
     */
    counted: boolean("counted").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({
      name: "daily_player_results_pkey",
      columns: [t.playerId, t.puzzleDay],
    }),
    check(
      "daily_player_results_counts_check",
      sql`${t.score} >= 0 and ${t.botPar} >= 0`,
    ),
    // Per-day reads (the roster's weekly rank and all-time bosses).
    index("daily_player_results_puzzle_day_idx").on(t.puzzleDay),
  ],
).enableRLS();

/**
 * Finished games counted publicly per IP (or IPv6 /64) per day. `ip_key` is
 * an HMAC of the IP bucket and the day (lib/request-ip `dayIpKey`), so keys
 * can't be linked across days. Rows older than yesterday are pruned.
 */
export const dailyCountedIps = pgTable(
  "daily_counted_ips",
  {
    puzzleDay: puzzleDay().notNull(),
    ipKey: text("ip_key").notNull(),
    games: integer("games").notNull(),
  },
  (t) => [
    primaryKey({
      name: "daily_counted_ips_pkey",
      columns: [t.puzzleDay, t.ipKey],
    }),
    check("daily_counted_ips_games_check", sql`${t.games} >= 1`),
  ],
).enableRLS();

/**
 * A public, spoiler-free link to one player's finished day (`/s/<id>`). The
 * random ID stands in for the player: the cookie ID never goes in a URL.
 * Created with the day's result (db/day-result.ts).
 */
export const shares = pgTable(
  "shares",
  {
    id: text("id").primaryKey(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id),
    puzzleDay: puzzleDay()
      .notNull()
      .references(() => dailySets.puzzleDay),
    createdAt: createdAt(),
  },
  (t) => [
    unique("shares_player_day_unique").on(t.playerId, t.puzzleDay),
    check("shares_id_check", sql`${t.id} ~ '^[0-9A-Za-z]{10}$'`),
  ],
).enableRLS();

/**
 * Shared fixed-window rate-limit counters (lib/rate-limit/postgres.ts), so
 * every server instance counts against the same limits. Keys are prefixed by
 * purpose and hold a player ID or a hashed IP, never a raw IP.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("rate_limits_reset_at_idx").on(t.resetAt),
    check("rate_limits_count_check", sql`${t.count} >= 1`),
  ],
).enableRLS();

/** Global tallies, e.g. all-time humans/AI rounds won and per-day tallies. */
export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  value: bigint("value", { mode: "number" }).notNull().default(0),
}).enableRLS();

/**
 * Facts about this database, set by hand per project and never by a
 * migration or script. `environment` (development, test or production) is
 * what CLI scripts check before writing (db/environment.ts).
 */
export const appMeta = pgTable(
  "app_meta",
  {
    key: text("key").primaryKey(),
    value: text("value").notNull(),
  },
  (t) => [
    check(
      "app_meta_environment_check",
      sql`${t.key} <> 'environment' or ${t.value} in ('development', 'test', 'production')`,
    ),
  ],
).enableRLS();

/**
 * Puzzle ideas sent in by players (`/suggest`). The app may only insert:
 * they hold answers, so nobody reads them back through the app. Reviewed
 * offline (`pnpm submissions:*`) and rewritten before anything ships.
 */
export const puzzleSubmissions = pgTable(
  "puzzle_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id),
    createdAt: createdAt(),
    kind: text("kind", { enum: SUGGESTION_KINDS }).notNull(),
    prompt: text("prompt").notNull(),
    options: jsonb("options").$type<string[]>().notNull(),
    answerKey: text("answer_key").notNull(),
    explanation: text("explanation").notNull(),
    sourceNote: text("source_note"),
    creditName: text("credit_name"),
    status: text("status", { enum: SUGGESTION_STATUSES })
      .notNull()
      .default("new"),
    reviewNote: text("review_note"),
  },
  (t) => [
    check("puzzle_submissions_kind_check", oneOf(t.kind, SUGGESTION_KINDS)),
    check(
      "puzzle_submissions_status_check",
      oneOf(t.status, SUGGESTION_STATUSES),
    ),
    check(
      "puzzle_submissions_answer_key_check",
      sql`${t.answerKey} in ('A', 'B', 'C')`,
    ),
    check(
      "puzzle_submissions_options_check",
      sql`jsonb_typeof(${t.options}) = 'array' and jsonb_array_length(${t.options}) = 3`,
    ),
    check(
      "puzzle_submissions_lengths_check",
      sql`char_length(${t.prompt}) between 1 and 600 and char_length(${t.explanation}) between 1 and 400 and coalesce(char_length(${t.sourceNote}), 0) <= 300 and coalesce(char_length(${t.creditName}), 0) <= 30`,
    ),
  ],
).enableRLS();

/**
 * Bug reports and feedback from players (`/feedback`). Insert-only for the
 * app, read offline (`pnpm feedback`). A puzzle report links its puzzle only
 * when the server found the round answered by that player.
 */
export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id),
    createdAt: createdAt(),
    kind: text("kind", { enum: FEEDBACK_KINDS }).notNull(),
    message: text("message").notNull(),
    page: text("page"),
    puzzleDay: puzzleDay(),
    round: integer("round"),
    puzzleId: uuid("puzzle_id").references(() => puzzles.id),
    userAgent: text("user_agent"),
    status: text("status", { enum: FEEDBACK_STATUSES })
      .notNull()
      .default("new"),
    reviewNote: text("review_note"),
  },
  (t) => [
    check("feedback_kind_check", oneOf(t.kind, FEEDBACK_KINDS)),
    check("feedback_status_check", oneOf(t.status, FEEDBACK_STATUSES)),
    check(
      "feedback_lengths_check",
      sql`char_length(${t.message}) between 1 and 2000 and coalesce(char_length(${t.page}), 0) <= 200 and coalesce(char_length(${t.userAgent}), 0) <= 300`,
    ),
    check("feedback_page_check", sql`${t.page} is null or ${t.page} like '/%'`),
    check(
      "feedback_round_check",
      sql`${t.round} is null or ${t.round} between 1 and ${sql.raw(String(ROUNDS_PER_DAY))}`,
    ),
    check(
      "feedback_puzzle_check",
      sql`${t.puzzleId} is null or (${t.kind} = 'puzzle' and ${t.puzzleDay} is not null and ${t.round} is not null)`,
    ),
  ],
).enableRLS();

// ---------- M1 pilot playtests (/pilot) ----------

/** One anonymous playtest: a fixed, category-balanced subset of approved puzzles. */
export const pilotSessions = pgTable("pilot_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** The anonymous player cookie, if present; never shown anywhere. */
  playerId: uuid("player_id"),
  createdAt: createdAt(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  /** Set by `pnpm pilot:exclude` (e.g. a test run); the report skips it. */
  excludedAt: timestamp("excluded_at", { withTimezone: true }),
  excludedReason: text("excluded_reason"),
}).enableRLS();

export const pilotSessionPuzzles = pgTable(
  "pilot_session_puzzles",
  {
    sessionId: uuid("session_id")
      .notNull()
      .references(() => pilotSessions.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    puzzleId: uuid("puzzle_id")
      .notNull()
      .references(() => puzzles.id),
  },
  (t) => [
    primaryKey({
      name: "pilot_session_puzzles_pkey",
      columns: [t.sessionId, t.position],
    }),
    unique("pilot_session_puzzles_puzzle_unique").on(t.sessionId, t.puzzleId),
    check("pilot_session_puzzles_position_check", sql`${t.position} >= 1`),
  ],
).enableRLS();

/** One answer per puzzle per session, enforced by the primary key. */
export const pilotResponses = pgTable(
  "pilot_responses",
  {
    sessionId: uuid("session_id").notNull(),
    puzzleId: uuid("puzzle_id").notNull(),
    choice: text("choice").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    /** Time from showing the puzzle to answering, measured in the browser. */
    ms: integer("ms").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({
      name: "pilot_responses_pkey",
      columns: [t.sessionId, t.puzzleId],
    }),
    foreignKey({
      name: "pilot_responses_session_puzzle_fk",
      columns: [t.sessionId, t.puzzleId],
      foreignColumns: [
        pilotSessionPuzzles.sessionId,
        pilotSessionPuzzles.puzzleId,
      ],
    }).onDelete("cascade"),
    check("pilot_responses_ms_check", sql`${t.ms} >= 0`),
  ],
).enableRLS();
