"""What the API runner sends, keeps and still has to do. No network, no database.

One JSON line per answer is kept in ``pipeline/results/<model>/<batch>.jsonl``
(committed, like ``pilot/results``): the runs are paid for once and can then be
imported into any database.
"""

from __future__ import annotations

import base64
import json
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from pipeline.grading import ParsedAnswer, parse_answer

# The only boss for now (DECISIONS 2026-12-16; SOLE_BOSS in lib/game.ts).
MODEL_ID = "claude-haiku-5-5"
DISPLAY_NAME = "Haiku 5.5"
TIER = "lightweight"

# The model's own defaults, sent explicitly so a later change can't go unnoticed.
EFFORT = "medium"
# Thinking counts towards this. A reply cut off here has no final answer.
MAX_TOKENS = 16_000

FIRST_RUNS = 3
MAX_RUNS = 10

# US dollars per million tokens, Batch API (half price), prompts up to 100K
# tokens. Checked 2026-12-16; https://platform.claude.com/docs/en/about-claude/pricing
BATCH_INPUT_USD = 0.05
BATCH_OUTPUT_USD = 0.25
# Planning guesses per run: the largest pilot picture is about 2,500 tokens.
TEXT_TOKENS = 300
IMAGE_TOKENS = 2_500
TYPICAL_OUTPUT_TOKENS = 3_000


@dataclass(frozen=True)
class PackPuzzle:
    id: str
    prompt: str
    image: Path | None
    option_keys: tuple[str, ...]
    input_hash: str
    content_hash: str
    round_type: str = ""
    approved: bool = True


@dataclass(frozen=True)
class Record:
    """One stored answer, as read back from a results file."""

    batch_id: str
    puzzle: str
    run_index: int
    input_hash: str
    content_hash: str
    option_keys: tuple[str, ...]
    requested_model: str
    model: str
    settings: dict[str, Any]
    run_at: str
    stop_reason: str | None
    text: str
    input_tokens: int
    output_tokens: int

    def parsed(self) -> ParsedAnswer:
        return parse_answer(self.text, self.option_keys, refused=self.stop_reason == "refusal")


@dataclass(frozen=True)
class PlannedRun:
    puzzle: PackPuzzle
    run_index: int

    @property
    def custom_id(self) -> str:
        return f"{self.puzzle.id}__{self.run_index}"


def load_pack(path: Path) -> list[PackPuzzle]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return [
        PackPuzzle(
            id=p["id"],
            prompt=p["prompt"],
            image=path.parent / p["image"] if p["image"] else None,
            option_keys=tuple(p["optionKeys"]),
            input_hash=p["inputHash"],
            content_hash=p["contentHash"],
            round_type=p["roundType"],
            approved=p["review"] == "approved",
        )
        for p in data["puzzles"]
    ]


def load_records(directory: Path) -> list[Record]:
    """Every stored answer, oldest batch file first by name."""
    records = []
    for path in sorted(directory.glob("*.jsonl")):
        for line in path.read_text(encoding="utf-8").splitlines():
            raw = json.loads(line)
            fields = {k: raw[k] for k in Record.__dataclass_fields__}
            fields["option_keys"] = tuple(fields["option_keys"])
            records.append(Record(**fields))
    return records


def runs_needed(answers: Sequence[str | None]) -> int:
    """How many more runs a puzzle needs, given its answers so far (None: the
    reply was refused or had no final answer).

    Three graded runs first; if those disagree, ten runs in all (EVAL_PIPELINE
    steps 3 and 5). Never more than ten, so an unanswerable puzzle stops too.
    """
    left = MAX_RUNS - len(answers)
    graded = [a for a in answers if a is not None]
    if left <= 0:
        return 0
    if len(graded) < FIRST_RUNS:
        return min(FIRST_RUNS - len(graded), left)
    return left if len(set(graded)) > 1 else 0


def plan_runs(pack: Iterable[PackPuzzle], records: Iterable[Record]) -> list[PlannedRun]:
    """The runs still to send. Answers to an older version of a puzzle don't count."""
    by_puzzle: dict[tuple[str, str], list[Record]] = {}
    for record in records:
        by_puzzle.setdefault((record.puzzle, record.content_hash), []).append(record)
    planned = []
    for puzzle in pack:
        done = by_puzzle.get((puzzle.id, puzzle.content_hash), [])
        start = max((r.run_index for r in done), default=-1) + 1
        needed = runs_needed([r.parsed().answer for r in done])
        planned += [PlannedRun(puzzle, start + i) for i in range(needed)]
    return planned


def request_settings() -> dict[str, Any]:
    """Stored with every run and shown on the rules page."""
    return {
        "reasoning": f"adaptive thinking, {EFFORT} effort (the model's default)",
        "max_tokens": MAX_TOKENS,
        "system_prompt": None,
        "sampling": "API defaults",
    }


def build_request(run: PlannedRun) -> dict[str, Any]:
    """One Message Batches request: the picture, then the prompt. No system
    prompt, no tools, no sampling settings."""
    content: list[dict[str, Any]] = []
    if run.puzzle.image:
        data = base64.standard_b64encode(run.puzzle.image.read_bytes()).decode("ascii")
        source = {"type": "base64", "media_type": "image/png", "data": data}
        content.append({"type": "image", "source": source})
    content.append({"type": "text", "text": run.puzzle.prompt})
    return {
        "custom_id": run.custom_id,
        "params": {
            "model": MODEL_ID,
            "max_tokens": MAX_TOKENS,
            "thinking": {"type": "adaptive"},
            "output_config": {"effort": EFFORT},
            "messages": [{"role": "user", "content": content}],
        },
    }


def cost_usd(input_tokens: int, output_tokens: int) -> float:
    return (input_tokens * BATCH_INPUT_USD + output_tokens * BATCH_OUTPUT_USD) / 1_000_000


def estimate_usd(runs: Sequence[PlannedRun]) -> tuple[float, float]:
    """(typical, most it can be): the second has every reply use all its tokens."""
    inputs = sum(TEXT_TOKENS + (IMAGE_TOKENS if r.puzzle.image else 0) for r in runs)
    return (
        cost_usd(inputs, TYPICAL_OUTPUT_TOKENS * len(runs)),
        cost_usd(inputs, MAX_TOKENS * len(runs)),
    )


def to_line(batch_id: str, sent: dict[str, Any], message: dict[str, Any], run_at: str) -> str:
    """A finished reply as one JSON line. ``sent`` is what was recorded for the
    request when the batch was submitted. The whole message is kept except the
    thinking blocks' signatures: long, encrypted and no use to a reader."""
    content = [{k: v for k, v in b.items() if k != "signature"} for b in message["content"]]
    usage = message["usage"]
    cached = (usage.get("cache_creation_input_tokens") or 0) + (
        usage.get("cache_read_input_tokens") or 0
    )
    return json.dumps(
        {
            "batch_id": batch_id,
            **sent,
            "model": message["model"],
            "run_at": run_at,
            "stop_reason": message["stop_reason"],
            "text": "".join(b["text"] for b in content if b["type"] == "text"),
            "input_tokens": usage["input_tokens"] + cached,
            "output_tokens": usage["output_tokens"],
            "message": {**message, "content": content},
        },
        ensure_ascii=False,
    )
