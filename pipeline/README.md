# WitCheck evaluation pipeline

The weekly, offline batch evaluation described in
[`docs/EVAL_PIPELINE.md`](../docs/EVAL_PIPELINE.md). It is the only part of
WitCheck that calls model APIs, and the web app never imports it.

This is a skeleton: every step raises `NotImplementedError`, and there are no
API calls or network access yet.

## Steps

`select → render → batch → grade → aggregate → validate → publish`, one module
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

## Secrets

Copy `.env.example` to `.env` (gitignored). `ANTHROPIC_API_KEY` belongs here
only, never in the web app's environment.
