# WitCheck evaluation pipeline

The weekly, offline batch evaluation described in
[`docs/EVAL_PIPELINE.md`](../docs/EVAL_PIPELINE.md). It is the only part of
WitCheck that calls model APIs, and the web app never imports it.

## Run Haiku 5.5 on the puzzles

Haiku 5.5 is the only boss for now (DECISIONS.md, 2026-12-16). These commands
run from the repository root:

| Command | What it does | Costs money |
|---|---|---|
| `pnpm eval:plan` | Shows what is left to run and an estimate | No |
| `pnpm eval:submit --yes` | Sends it to the Message Batches API | **Yes** |
| `pnpm eval:collect` | Saves the replies in `results/` once they are ready | No |
| `pnpm eval:import` | Grades the saved replies and stores them in the database | No |

1. Run `plan`, then `submit --yes`. Without `--yes` nothing is sent. It refuses a batch that could cost more than $3;
   change that with `--max-usd`.
2. Wait. Batches are usually ready within an hour, at most a day. Run `collect`;
   it says if it is too early.
3. Puzzles whose first three answers disagree need seven more runs. If `collect`
   says some are left, run both once more.
4. Commit the new files in `results/`. They are the record of what was paid for.
5. Run `import` for dev. For production, set `DATABASE_URL_DIRECT` to the
   production database and add `--yes`. The same files work for both.

To run one kind of puzzle, add `--type visual` (any round type) to `plan`,
`submit` and `collect`. Add `--pending` to try puzzles before you approve them.

Without `--pending`, only approved puzzles are sent. Finished ones are skipped, and a puzzle whose
text or picture changed is run again. Answers to an older version
of a puzzle stay in `results/` but are not imported. Import before you set a day's par: later
runs for its puzzles are skipped, because the par is fixed.

Each request holds the picture, the prompt and nothing else: no system prompt,
no tools, the model's default reasoning (adaptive thinking, medium effort).
Don't lower the effort to make the model fail (DECISIONS.md, 2026-12-06).

## The API key

Use a key from the [Claude Console](https://platform.claude.com/keys/api-keys).
The Console is a separate account from claude.ai, with its own credits.

Copy `.env.example` to `.env` in this folder and put the key there. The file is
gitignored. The key belongs only here: never in `.env.local`, in Vercel or in a
Windows environment variable, where other tools would pick it up and bill it.

## Later: the weekly run

`pipeline.run` is a skeleton for several bosses: every step raises
`NotImplementedError`.

Its steps: `select → render → batch → grade → aggregate → validate → publish`, one module
each in `src/pipeline/steps/`.

## Commands

Requires [uv](https://docs.astral.sh/uv/) and Python 3.13.

```bash
cd pipeline
uv sync                                              # create .venv and install
uv run python -m pipeline.run --week 2026-W50 --dry-run
uv run ruff format --check .                         # formatter check
uv run ruff check .                                  # lint
uv run pytest                                        # tests
```

From the repository root, `pnpm pipeline:check` runs the three checks.
