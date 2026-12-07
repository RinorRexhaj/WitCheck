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

# "Final answer: B", "**Final Answer:** (b)", "Final answer - B.", "final answer is B"
_FINAL = re.compile(
    r"final\s+answer\s*(?:is\s*)?[:：\-–—]?\s*[*_`]*\s*\(?\s*([A-Za-z])\s*\)?(?![A-Za-z])",
    re.IGNORECASE,
)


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
    matches = _FINAL.findall(reply)
    if matches:
        letter = matches[-1].upper()
        if letter in option_keys:
            return ParsedAnswer("parsed", letter)
        return ParsedAnswer("unparseable", None)
    stripped = reply.strip().strip("*_`.()").upper()
    if stripped in option_keys:
        return ParsedAnswer("parsed", stripped)
    return ParsedAnswer("unparseable", None)
