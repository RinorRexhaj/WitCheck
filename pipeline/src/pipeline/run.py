"""Command-line entry point: ``python -m pipeline.run --week 2026-W50 [--dry-run]``."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence

from pipeline.context import WeekContext
from pipeline.steps import STEPS


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipeline.run",
        description="Run the weekly WitCheck model evaluation.",
    )
    parser.add_argument("--week", required=True, help="ISO week to evaluate, e.g. 2026-W50")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="print the plan without running any step or calling any API",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        ctx = WeekContext.for_week(args.week, dry_run=args.dry_run)
    except ValueError as error:
        print(f"error: {error}", file=sys.stderr)
        return 2

    print(f"Week {ctx.week}: {ctx.start.isoformat()} to {ctx.end.isoformat()} (UTC days)")
    if ctx.dry_run:
        print("Dry run. Steps that would run:")
        for index, step in enumerate(STEPS, start=1):
            print(f"  {index}. {step.name}: {step.summary}")
        return 0

    for step in STEPS:
        try:
            step.run(ctx)
        except NotImplementedError as error:
            print(f"error: step {step.name!r} is not implemented yet: {error}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
