"""Aggregate graded runs per puzzle and model, and compute each day's par.

Per puzzle and model: runs, correct, unparseable, pass rate and the modal wrong
answer. Per day: ``bot_par``, the boss's expected score under the scoring rule
in ``lib/scoring`` (pass rate over graded runs x round points, round 5 double,
rounded half-down). A par is set once and never changes (migration 0007).
See docs/EVAL_PIPELINE.md, step 6.
"""

from pipeline.context import WeekContext


def run(ctx: WeekContext) -> None:
    """Aggregate results and compute bot par."""
    raise NotImplementedError(f"aggregate is not implemented yet ({ctx.week})")
