"""Validate the week's results and fail loudly before anything is published.

Fails on failed or missing batch requests, any puzzle with fewer than 3 graded
runs, an unparseable rate above the threshold, or a day whose par is trivially
easy or impossible against the target balance. A human reviews pass rates,
modal wrong answers and sample raw responses after this step.
See docs/EVAL_PIPELINE.md, steps 7 and 8.
"""

from pipeline.context import WeekContext


def run(ctx: WeekContext) -> None:
    """Validate results; raise on any problem."""
    raise NotImplementedError(f"validate is not implemented yet ({ctx.week})")
