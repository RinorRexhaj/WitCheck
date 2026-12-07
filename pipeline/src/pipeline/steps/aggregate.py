"""Aggregate graded runs per puzzle and model, and compute each day's par.

Per puzzle and model: runs, correct, unparseable, pass rate and the modal wrong
answer. Per day: ``bot_par`` (rounds where the pass rate is under 50% count as
bot losses; the exact rule is configurable and still open).
See docs/EVAL_PIPELINE.md, step 6.
"""

from pipeline.context import WeekContext


def run(ctx: WeekContext) -> None:
    """Aggregate results and compute bot par."""
    raise NotImplementedError(f"aggregate is not implemented yet ({ctx.week})")
