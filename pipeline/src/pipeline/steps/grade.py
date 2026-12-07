"""Parse each raw response into an answer key and grade it.

Answers are parsed into the puzzle's keys (A/B/C or the defined format).
Unparseable responses are flagged, never automatically counted as wrong.
Raw responses are kept unedited.
See docs/EVAL_PIPELINE.md, step 4.
"""

from pipeline.context import WeekContext


def run(ctx: WeekContext) -> None:
    """Parse and grade every run."""
    raise NotImplementedError(f"grade is not implemented yet ({ctx.week})")
