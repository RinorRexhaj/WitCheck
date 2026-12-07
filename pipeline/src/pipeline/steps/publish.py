"""Publish the reviewed week to the shared database and log the run.

Inserts ``model_runs`` (immutable: new rows only, never updates),
``model_results`` and each day's ``bot_par``, then marks puzzles published.
Upload a few days before the week starts. Logs batch IDs, model IDs, settings,
token counts and cost for the Rules of Engagement page.
See docs/EVAL_PIPELINE.md, steps 9 and 10.
"""

from pipeline.context import WeekContext


def run(ctx: WeekContext) -> None:
    """Write results to the database and log the run."""
    raise NotImplementedError(f"publish is not implemented yet ({ctx.week})")
