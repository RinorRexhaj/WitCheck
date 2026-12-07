"""The pipeline steps, in the order they run."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from pipeline.context import WeekContext
from pipeline.steps import aggregate, batch, grade, publish, render, select, validate


@dataclass(frozen=True)
class Step:
    name: str
    summary: str
    run: Callable[[WeekContext], None]


def _step(name: str, module: object) -> Step:
    doc = (getattr(module, "__doc__", None) or "").strip()
    summary = doc.splitlines()[0] if doc else name
    return Step(name=name, summary=summary, run=module.run)  # type: ignore[attr-defined]


STEPS: tuple[Step, ...] = (
    _step("select", select),
    _step("render", render),
    _step("batch", batch),
    _step("grade", grade),
    _step("aggregate", aggregate),
    _step("validate", validate),
    _step("publish", publish),
)
