"""Render the exact model input for each selected puzzle.

Text prompt plus images (SVG rasterized to PNG) or numbered frame sequences for
animations, matching what players see. Stores a hash of each input so every
model run records exactly what the model was given.
See docs/EVAL_PIPELINE.md, step 2.
"""

from pipeline.context import WeekContext


def run(ctx: WeekContext) -> None:
    """Render model inputs and their hashes."""
    raise NotImplementedError(f"render is not implemented yet ({ctx.week})")
