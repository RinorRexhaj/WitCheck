"""Submit model runs through the official Message Batches API.

Round 1: 3 runs per puzzle per boss model. Adaptive round 2: 7 more runs (10
total) for puzzles where the first 3 disagree. Flagships run at their default
reasoning setting. Official APIs only, never consumer chat apps.
See docs/EVAL_PIPELINE.md, steps 3 and 5.
"""

from pipeline.context import WeekContext


def run(ctx: WeekContext) -> None:
    """Submit and collect batch runs."""
    raise NotImplementedError(f"batch is not implemented yet ({ctx.week})")
