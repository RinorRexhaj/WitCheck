"""Select the week's 35 approved puzzles (7 days x 5 rounds) and the boss schedule.

Reads ``puzzles`` where ``status = 'approved'`` and the boss model for each
weekday (lightweight Mon-Tue, balanced Wed-Fri, flagships Sat-Sun). Produces
the puzzle for each (day, round) and the boss per day.
See docs/EVAL_PIPELINE.md, step 1.
"""

from pipeline.context import WeekContext


def run(ctx: WeekContext) -> None:
    """Select the week's puzzles and boss schedule."""
    raise NotImplementedError(f"select is not implemented yet ({ctx.week})")
