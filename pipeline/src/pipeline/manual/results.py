"""Read result files: ``pilot/results/<model>/<puzzle>__chat<N>.md``.

Each file has front matter describing how the model was run, then the
model's reply pasted unedited. Files whose reply is still empty are skipped.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from pathlib import Path

TIERS = ("lightweight", "balanced", "flagship")

_LINE = re.compile(r"^([a-z_]+):[ \t]*(.*?)[ \t]*(?:#.*)?$")


class ResultFileError(ValueError):
    """A result file that cannot be imported, with the reason."""


@dataclass(frozen=True)
class ManualRun:
    path: Path
    puzzle: str
    model_label: str
    tier: str
    app: str
    model_shown: str
    model_id: str
    settings_shown: str
    memory: str
    refused: bool
    chat: int
    run_date: date
    reply: str


def parse_front_matter(text: str) -> tuple[dict[str, str], str]:
    lines = text.replace("\r\n", "\n").split("\n")
    if not lines or lines[0].strip() != "---":
        raise ResultFileError("missing front matter (the file must start with ---)")
    try:
        end = next(i for i in range(1, len(lines)) if lines[i].strip() == "---")
    except StopIteration as error:
        raise ResultFileError("front matter is not closed with ---") from error
    fields: dict[str, str] = {}
    for line in lines[1:end]:
        if not line.strip():
            continue
        match = _LINE.match(line)
        if not match:
            raise ResultFileError(f"cannot read front-matter line: {line!r}")
        fields[match.group(1)] = match.group(2)
    return fields, "\n".join(lines[end + 1 :]).strip()


def parse_result_file(path: Path) -> ManualRun | None:
    """Parse one file; return None when the reply has not been pasted yet."""
    fields, reply = parse_front_matter(path.read_text(encoding="utf-8"))
    if not reply:
        return None

    def required(name: str) -> str:
        value = fields.get(name, "").strip()
        if not value:
            raise ResultFileError(f"{name} is empty")
        return value

    tier = required("tier")
    if tier not in TIERS:
        raise ResultFileError(f"tier must be one of {', '.join(TIERS)}")
    refused = fields.get("refused", "no").strip().lower()
    if refused not in ("yes", "no"):
        raise ResultFileError("refused must be yes or no")
    try:
        chat = int(required("chat"))
        run_date = date.fromisoformat(required("date"))
    except ValueError as error:
        raise ResultFileError(f"bad chat number or date: {error}") from error

    run = ManualRun(
        path=path,
        puzzle=required("puzzle"),
        model_label=required("model_label"),
        tier=tier,
        app=required("app"),
        model_shown=required("model_shown"),
        model_id=fields.get("model_id", "").strip(),
        settings_shown=fields.get("settings_shown", "").strip(),
        memory=fields.get("memory", "").strip() or "unknown",
        refused=refused == "yes",
        chat=chat,
        run_date=run_date,
        reply=reply,
    )
    expected = f"{run.puzzle}__chat{run.chat}.md"
    if path.name != expected or path.parent.name != run.model_label:
        raise ResultFileError(
            f"file must be {run.model_label}/{expected} to match its front matter"
        )
    return run


def read_results(root: Path) -> tuple[list[ManualRun], list[tuple[Path, str]], int]:
    """All filled-in runs, the files with errors, and how many are still empty."""
    runs: list[ManualRun] = []
    errors: list[tuple[Path, str]] = []
    empty = 0
    for path in sorted(root.glob("*/*.md")):
        try:
            run = parse_result_file(path)
        except ResultFileError as error:
            errors.append((path, str(error)))
            continue
        if run is None:
            empty += 1
        else:
            runs.append(run)
    return runs, errors, empty
