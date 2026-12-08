"""Aggregate graded runs per puzzle and model (EVAL_PIPELINE step 6)."""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass

from pipeline.grading import ParseStatus


@dataclass(frozen=True)
class GradedRun:
    parse_status: ParseStatus
    parsed_answer: str | None
    is_correct: bool | None


@dataclass(frozen=True)
class Aggregate:
    runs: int
    correct: int
    unparseable: int
    refused: int
    modal_wrong_answer: str | None

    @property
    def graded(self) -> int:
        """Runs with a gradable answer: unparseable and refused runs don't count."""
        return self.runs - self.unparseable - self.refused

    @property
    def pass_rate(self) -> float | None:
        """Correct over graded runs (DECISIONS), None with no graded run."""
        return self.correct / self.graded if self.graded else None


def aggregate(runs: Iterable[GradedRun]) -> Aggregate:
    """Count outcomes. The modal wrong answer is the most common parsed wrong
    answer; ties go to the alphabetically first answer so results are stable."""
    runs = list(runs)
    wrong = Counter(
        run.parsed_answer
        for run in runs
        if run.parse_status == "parsed" and run.is_correct is False and run.parsed_answer
    )
    modal = None
    if wrong:
        top = max(wrong.values())
        modal = sorted(answer for answer, count in wrong.items() if count == top)[0]
    return Aggregate(
        runs=len(runs),
        correct=sum(1 for run in runs if run.is_correct is True),
        unparseable=sum(1 for run in runs if run.parse_status == "unparseable"),
        refused=sum(1 for run in runs if run.parse_status == "refused"),
        modal_wrong_answer=modal,
    )
