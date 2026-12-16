# EVAL_PIPELINE.md — weekly model evaluation

The pipeline turns a week of approved puzzles into stored, verifiable model results. It runs **once a week, offline**, and is the only part of the system that calls model APIs.

## What runs today

Haiku 5.5 is the only boss (DECISIONS.md, 2026-12-16), and `pnpm eval:plan`, `eval:submit`, `eval:collect` and `eval:import` cover steps 2 to 6 below for it. How to use them is in `pipeline/README.md`. There is no weekly job: run them whenever new puzzles are approved. The rest of this page is the fuller plan for several bosses.

## Principles

- **Official APIs only**, via the Message Batches API (about 50% cheaper; results within 24 h). No automation of consumer chat apps.
- **Run models the way people use them.** Flagships at their default reasoning setting. Do not disable reasoning to make a model fail.
- **Multiple runs, reported as a pass rate.** Single samples are not shown to players.
- **Everything is logged:** exact model ID, date, settings, raw responses. This feeds the public Rules of Engagement page.
- **A human reviews before publishing.**

## Weekly steps

1. **Select** — take 7 days × 5 approved puzzles (35) from `puzzles` where `status = approved`, plus the boss schedule for the week.
2. **Render inputs** — produce the exact model input for each puzzle: text prompt, plus images (SVG rasterized to PNG) or frame sequences for animations. Store a hash of the input with each run.
3. **Batch round 1** — 3 runs per puzzle per boss model.
4. **Grade** — parse each response into one of the answer keys (A/B/C or the defined format). Unparseable → flagged, not counted as wrong automatically.
5. **Adaptive round 2** — for puzzles where the 3 runs disagree, submit 7 more runs (total 10).
6. **Aggregate** — per puzzle/model: runs, correct, pass rate, modal wrong answer. Compute `bot_par` per day with the scoring rule in `lib/scoring` (DECISIONS.md): the boss's expected score, pass rate over graded runs × round points (round 5 counts double), rounded half-down. A par is set once and never changes (migration 0007); a day without one cannot be published.
7. **Validate** (script fails loudly on):
   - failed or missing batch requests,
   - any puzzle with fewer than 3 graded runs,
   - unparseable rate above threshold,
   - a day where the bot's par makes the day trivially easy or impossible against the target balance.
8. **Human review** — skim pass rates, modal wrong answers and a sample of raw responses.
9. **Publish** — write `model_runs`, `model_results`, then set each day's `daily_sets.bot_par` once (today: `pnpm daily:set-par --date … --publish`); set puzzles to `published`. Upload at least a few days before the week starts (keep a buffer).
10. **Log** the run (MLflow or equivalent) with batch IDs, model IDs, settings, token counts and cost.

## Cost reference (assumption — check current pricing)

Haiku 5.5 through the Batch API costs $0.05 / M input and $0.25 / M output tokens: about $0.25 for 3 runs on 92 puzzles at ~3k output tokens per reply. `eval:plan` prints the estimate and `eval:collect` the real cost. The table below is for a flagship.

Assuming Opus-class pricing of $5 / M input and $25 / M output tokens, with the 50% batch discount, ~1.5k input and ~4k output tokens per request:

| Scenario | Requests / week | Approx. cost / week |
|---|---|---|
| 10 runs per puzzle | 350 | ~$19 |
| Adaptive (3, then 10 if split) | ~175 | ~$10 |
| 10 runs, heavy thinking (~12k output) | 350 | ~$55 |

Output tokens dominate. The reasoning setting is the main cost lever and must be published.

## Pilot (before launch)

To choose which round types ship:

1. ~20 candidate puzzles per category.
2. 2–3 target models × 10 runs, default reasoning settings.
3. 20–30 human playtesters on the same puzzles.
4. Rank categories by (human pass rate − bot pass rate). Drop categories with a gap under ~20 points against weekend models.

## Output contract (what the app reads)

The exact schema is `db/schema.ts`.

- `models(model_id, provider, display_name, tier)` for every boss
- `model_results(puzzle_id, model_id, runs, correct, unparseable, modal_wrong_answer)`
- `model_runs` rows for the raw-answer reveal: append-only (the database rejects updates and deletes), each with `settings` (`reasoning`, `max_tokens`, `system_prompt`, …), `input_hash`, `parse_status` and `is_correct` (null when unparseable)
- `daily_sets(puzzle_day, game_number, boss_model_id, bot_par, published_at)`
- `daily_set_rounds(puzzle_day, round 1–5, puzzle_id)`: which puzzle plays in which round; a puzzle is used at most once

## Rules of Engagement page (generated from the logs)

For each boss: provider, exact model ID, reasoning/thinking setting, max tokens, sampling settings where supported, system prompt (none), number of runs, date range of runs, how answers are parsed and graded.
