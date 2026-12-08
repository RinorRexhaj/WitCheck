"""Parse a model's reply into one of the puzzle's answer keys.

Used for manual chat runs now and for API batch runs later (EVAL_PIPELINE
step 4). A reply without a recognisable final answer is ``unparseable`` and
a declined request is ``refused``: neither is ever counted as wrong.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal

ParseStatus = Literal["parsed", "unparseable", "refused"]

# Bump when parsing changes: every run records the version that graded it, so
# a later fix adds superseding runs instead of editing any (rule 3).
GRADER_VERSION = 2

# "Final answer" and whatever follows it on the same line.
_FINAL = re.compile(r"final\s+answer([^\n]*)", re.IGNORECASE)

# The start of that clause: "is", a separator, markdown, "option", then one
# letter, optionally in brackets. ``rest`` is everything after it.
_CLAUSE = re.compile(
    r"^\s*(?:is\s*)?[:：\-–—]?(?:[*_`]|\s)*(?:option\s+)?"
    r"\(?\s*(?P<letter>[A-Za-z])(?P<close>\s*\))?(?P<rest>.*)$",
    re.IGNORECASE,
)

# A second option right after the first: "A or B", "A/B", "A and C", "A, B".
_SECOND = re.compile(
    r"^\s*[*_`]*\s*(?:or|and|/|,|&)\s*(?:option\s+)?\(?\s*[A-Za-z]\s*\)?(?![A-Za-z])",
    re.IGNORECASE,
)


def _clause_answer(clause: str) -> str | None:
    """The single option letter a final-answer clause names, else None.

    An uppercase letter counts when no letter follows it ("A.", "B)", "C is
    right"). A lowercase letter counts only when it stands alone, so the
    article in "my final answer is a tie" is not option A. Two options
    ("A or B") are ambiguous.
    """
    match = _CLAUSE.match(clause)
    if not match:
        return None
    letter, rest = match["letter"], match["rest"]
    if rest[:1].isalpha():
        return None  # part of a word: "Clockwise", "Option"
    if letter.islower() and not match["close"]:
        # Lowercase: only before end of line or closing punctuation.
        if not re.match(r"^\s*(?:[).,*_`!]|$)", rest):
            return None
    if _SECOND.match(rest):
        return None
    return letter.upper()


@dataclass(frozen=True)
class ParsedAnswer:
    status: ParseStatus
    answer: str | None


def parse_answer(
    reply: str, option_keys: tuple[str, ...], *, refused: bool = False
) -> ParsedAnswer:
    """Return the last ``Final answer: X`` in the reply, if X is one of the options."""
    if refused:
        return ParsedAnswer("refused", None)
    clauses = _FINAL.findall(reply)
    if clauses:
        # The last final-answer clause decides, even if it is unclear.
        letter = _clause_answer(clauses[-1])
        if letter in option_keys:
            return ParsedAnswer("parsed", letter)
        return ParsedAnswer("unparseable", None)
    stripped = reply.strip().strip("*_`.()").upper()
    if stripped in option_keys:
        return ParsedAnswer("parsed", stripped)
    return ParsedAnswer("unparseable", None)
