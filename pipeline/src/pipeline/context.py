"""Shared run context passed to every pipeline step."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, timedelta

_ISO_WEEK = re.compile(r"(\d{4})-W(\d{2})")


def parse_iso_week(value: str) -> tuple[date, date]:
    """Return the Monday and Sunday of an ISO week written like ``2026-W50``.

    Raises ``ValueError`` for anything that is not a real ISO week.
    """
    match = _ISO_WEEK.fullmatch(value)
    if match is None:
        raise ValueError(f"{value!r} is not an ISO week like 2026-W50")
    year, week = int(match.group(1)), int(match.group(2))
    try:
        monday = date.fromisocalendar(year, week, 1)
    except ValueError as error:
        raise ValueError(f"{value!r} is not a valid ISO week") from error
    return monday, monday + timedelta(days=6)


@dataclass(frozen=True)
class WeekContext:
    """The week being evaluated. Puzzle days are UTC calendar days."""

    week: str
    start: date
    end: date
    dry_run: bool

    @classmethod
    def for_week(cls, week: str, *, dry_run: bool) -> WeekContext:
        start, end = parse_iso_week(week)
        return cls(week=week, start=start, end=end, dry_run=dry_run)
