# ARCHITECTURE.md

## Overview

Two independent halves share one Postgres database:

```
                 weekly, offline                               daily, online
┌──────────────────────────────────────┐        ┌───────────────────────────────────────┐
│ /pipeline (Python)                   │        │ Next.js app                           │
│ 1. load approved puzzles for week    │        │ GET  /            home (cached)       │
│ 2. Batch API → model runs (N×)       │ writes │ GET  /play        today's puzzles     │
│ 3. grade + aggregate (pass rate,     ├───────►│ POST /api/submit  grade one round     │
│    modal wrong answer)               │  DB    │ GET  /api/stats   tug-of-war, totals  │
│ 4. validate, then publish week       │        │ GET  /s/<id>/card.png share image     │
└──────────────────────────────────────┘        └───────────────────────────────────────┘
```

The app only **reads** puzzle and model-run data, and **writes** player submissions and counters. A pipeline bug cannot take the site down; an app bug cannot corrupt model results.

## Daily flow

1. Server computes `puzzle_day = current UTC date`.
2. `/play` loads the 5 published puzzles for that day: prompt, options, asset URLs, round type. **No answers, no bot data.**
3. Player answers a round → `POST /api/submit { day, round, choice }`.
4. Server validates (day is today, round not already answered by this player, rate limit), grades against the stored answer, stores the submission, increments counters, and returns: correct answer, player result, bot pass rate, bot modal wrong answer.
5. After round 5, server returns the day summary: player score, bot par, record updates.
6. Raw model responses are fetched on demand from `/api/runs?puzzle=…` only after the player has submitted that round.

## Caching

- The daily puzzle payload is identical for everyone: it is cached per UTC day and refreshed every minute, so a correction shows soon (`lib/daily-cache.ts`). The cache is in the server's memory: on a serverless host each instance fills its own, and a miss reads the database.
- `/api/stats` (tug-of-war, all-time score) can be cached for 15–30 s; the client polls it. No WebSockets.
- Submissions are never cached.

## Data model (proposed)

Implemented in `db/schema.ts`. Differences from the sketch below (a `daily_set_rounds` join table instead of `puzzle_ids`, a `models` table, `game_number`, extra `model_runs` fields, an immutability trigger and row-level security) are recorded in `docs/DECISIONS.md` (2026-12-07).

```sql
-- puzzles authored + reviewed by a human
puzzles (
  id uuid pk,
  round_type text,            -- physics | altered_classic | shell_game | grid_rule | predict_bot
  prompt text,
  options jsonb,              -- [{key, label}]
  answer_key text,            -- server-only
  assets jsonb,               -- SVG/animation descriptors or blob URLs
  generator jsonb,            -- seed + params if procedurally generated
  source_note text,           -- inspiration/source + license
  status text,                -- draft | approved | published | retired
  created_at timestamptz
)

daily_sets (
  puzzle_day date pk,         -- UTC day
  boss_model_id text,
  puzzle_ids uuid[5],
  bot_par int,                -- set once from model_results (lib/scoring); required to publish
  published_at timestamptz
)

model_runs (                  -- one row per API call; immutable
  id uuid pk,
  puzzle_id uuid fk,
  provider text,
  model_id text,              -- exact versioned ID
  settings jsonb,             -- reasoning level, max tokens, temperature (if supported), system prompt
  batch_id text,
  run_index int,
  raw_response text,
  parsed_answer text,
  is_correct bool,
  input_tokens int, output_tokens int,
  created_at timestamptz
)

model_results (               -- aggregate per puzzle per model
  puzzle_id uuid, model_id text,
  runs int, correct int,      -- pass rate = correct / runs
  modal_wrong_answer text,
  primary key (puzzle_id, model_id)
)

players (id uuid pk, created_at timestamptz, user_id uuid null, tester_at timestamptz null)   -- anonymous cookie ID first; tester_at: the owner's own browsers (pnpm testers)
submissions (
  player_id uuid, puzzle_day date, round int,
  choice text, is_correct bool, created_at timestamptz,
  primary key (player_id, puzzle_day, round)
)
daily_player_results (player_id, puzzle_day, score, bot_par, beat_boss bool, primary key (player_id, puzzle_day))
counters (key text pk, value bigint)   -- answer tallies and games beaten/lost (days:beat, days:lost), all-time and per day
```

Indexes: `submissions(puzzle_day)`, `model_runs(puzzle_id, model_id)`.

## Identity

- V1: anonymous `player_id` in an httpOnly cookie, created on first visit.
- Later: optional sign-in; link the anonymous `player_id` to `user_id` so history carries over.

## Anti-cheat and integrity

- Answers never leave the server before submission.
- One submission per `(player, day, round)`; enforce in the DB with the primary key.
- Rate limit `/api/submit` by player ID and IP (e.g. Upstash Ratelimit or a Postgres token bucket).
- Global counters only count submissions that pass validation.

## Share image

A finished day gets a random 10-character share ID (`shares`). `/s/<id>` is the public, spoiler-free page and `/s/<id>/card.png` renders its card with `next/og` (score, par, solved/missed squares; never answers). The image sits outside `/api/`, which robots.txt closes: X and LinkedIn show no preview image they are told not to fetch. `/api/og?share=<id>` still serves the same image for older links. The player cookie ID never appears in a URL. The text version is generated client-side from the same data.

## Environments and secrets

- `DATABASE_URL` (pooled) for the app, `DATABASE_URL_DIRECT` for migrations.
- `ANTHROPIC_API_KEY` (and other providers) exist **only** in the pipeline environment, never in the web app.

## Open questions

- Whether shell-game animations are rendered as SVG + the Web Animations API in the browser and as frame sequences for the model (proposed), or as video.

Decided since (DECISIONS.md): Postgres on Supabase with rate limits in a shared Postgres table; round 5 counts double and the par is the boss's expected score.
