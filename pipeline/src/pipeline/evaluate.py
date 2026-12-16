"""Run Haiku 5.5 on the approved puzzles through the Message Batches API.

    uv run python -m pipeline.evaluate plan       # what is left to run, and its cost. Free.
    uv run python -m pipeline.evaluate submit --yes   # send it. Costs money.
    uv run python -m pipeline.evaluate collect    # save the replies once they are ready

From the repository root: ``pnpm eval:plan``, ``eval:submit``, ``eval:collect``.
Repeat submit and collect until plan says nothing is left: puzzles whose first
three answers disagree get a second round. Then import with ``pnpm eval:import``.

The key is ``ANTHROPIC_API_KEY`` in ``pipeline/.env`` (gitignored).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from collections import Counter
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from pipeline.api_runs import (
    MAX_TOKENS,
    MODEL_ID,
    PlannedRun,
    build_request,
    cost_usd,
    estimate_usd,
    load_pack,
    load_records,
    plan_runs,
    request_settings,
    to_line,
)

PIPELINE_DIR = Path(__file__).resolve().parents[2]
# Under the Batch API's 256 MB limit; a full run of the bank is far below it.
MAX_BATCH_BYTES = 200_000_000
MAYBE_SENT = (
    "The batch may still have been accepted. Look under Batches in the Claude Console "
    "before you submit again, or you could pay twice."
)


class Workspace:
    """The folders the runner reads and writes."""

    def __init__(self, root: Path, *, round_type: str | None = None, pending: bool = False) -> None:
        self.round_type = round_type
        self.include_pending = pending
        self.pack = root / "work" / "pack.json"
        self.pending = root / "work" / "pending"
        self.results = root / "results" / MODEL_ID

    def planned(self) -> list[PlannedRun]:
        if not self.pack.exists():
            raise SystemExit("No puzzles prepared. Run pnpm eval:plan from the repository root.")
        chosen = [
            p
            for p in load_pack(self.pack)
            if (p.approved or self.include_pending) and self.round_type in (None, p.round_type)
        ]
        return plan_runs(chosen, load_records(self.results))

    def pending_files(self) -> list[Path]:
        return sorted(self.pending.glob("*.json"))


def load_api_key(env_file: Path, environ: dict[str, str]) -> str:
    """The key from ``pipeline/.env`` (or the environment). Never printed."""
    key = environ.get("ANTHROPIC_API_KEY", "")
    if not key and env_file.exists():
        for line in env_file.read_text(encoding="utf-8-sig").splitlines():
            name, _, value = line.partition("=")
            if name.strip() == "ANTHROPIC_API_KEY":
                key = value.strip().strip("\"'")
    if not key:
        raise SystemExit(
            "No API key. Put ANTHROPIC_API_KEY=your-key in pipeline/.env (see pipeline/README.md)."
        )
    return key


def make_client(*, retries: int) -> Any:
    import anthropic  # imported here so planning and tests need no key

    key = load_api_key(PIPELINE_DIR / ".env", dict(os.environ))
    return anthropic.Anthropic(api_key=key, max_retries=retries)


def describe(runs: Sequence[PlannedRun]) -> str:
    puzzles = {r.puzzle.id for r in runs}
    typical, most = estimate_usd(runs)
    return (
        f"{len(runs)} runs on {len(puzzles)} puzzles with {MODEL_ID}: "
        f"about ${typical:.2f}, at most ${most:.2f}."
    )


def submit(ws: Workspace, client: Any, *, max_usd: float, yes: bool) -> int:
    if ws.pending_files():
        print("A batch is already on its way. Run collect first, so nothing is paid for twice.")
        return 1
    runs = ws.planned()
    if not runs:
        print("Nothing left to run.")
        return 0
    print(describe(runs))
    _, most = estimate_usd(runs)
    if most > max_usd:
        print(f"Not sent: it could cost more than --max-usd {max_usd:.2f}. Raise it to go ahead.")
        return 1
    if not yes:
        print("Not sent: this costs money. Run it again with --yes to send it.")
        return 1
    requests = [build_request(run) for run in runs]
    if len(json.dumps(requests)) > MAX_BATCH_BYTES:
        print("Not sent: too large for one batch.")
        return 1

    # Prove the folder is writable before paying: the file below is how the
    # replies are found again.
    ws.pending.mkdir(parents=True, exist_ok=True)
    sent = {
        run.custom_id: {
            "puzzle": run.puzzle.id,
            "run_index": run.run_index,
            "input_hash": run.puzzle.input_hash,
            "content_hash": run.puzzle.content_hash,
            "option_keys": list(run.puzzle.option_keys),
            "requested_model": MODEL_ID,
            "settings": request_settings(),
        }
        for run in runs
    }
    draft = ws.pending / "draft.tmp"
    draft.write_text(json.dumps(sent, ensure_ascii=False), encoding="utf-8")
    batch = client.messages.batches.create(requests=requests)
    draft.replace(ws.pending / f"{batch.id}.json")
    print(f"Sent as {batch.id}. Usually ready within an hour; then run collect.")
    return 0


def collect(ws: Workspace, client: Any) -> int:
    """Saves every finished batch. Safe to repeat."""
    pending = ws.pending_files()
    if not pending:
        print("No batch on its way.")
        return 0
    waiting = False
    for path in pending:
        batch_id = path.stem
        batch = client.messages.batches.retrieve(batch_id)
        if batch.processing_status != "ended":
            counts = batch.request_counts
            print(f"{batch_id}: not ready, {counts.processing} still running. Try again later.")
            waiting = True
            continue
        sent = json.loads(path.read_text(encoding="utf-8"))
        ended = batch.ended_at or datetime.now(UTC)
        lines, failed = [], Counter[str]()
        tokens_in = tokens_out = cut_off = 0
        for result in client.messages.batches.results(batch_id):
            if result.result.type != "succeeded":
                failed[result.result.type] += 1
                continue
            message = result.result.message.model_dump(mode="json")
            line = to_line(batch_id, sent[result.custom_id], message, ended.isoformat())
            lines.append((result.custom_id, line))
            saved = json.loads(line)
            tokens_in += saved["input_tokens"]
            tokens_out += saved["output_tokens"]
            cut_off += saved["stop_reason"] == "max_tokens"
        if lines:
            ws.results.mkdir(parents=True, exist_ok=True)
            target = ws.results / f"{batch_id}.jsonl"
            draft = target.with_suffix(".tmp")
            text = "".join(f"{line}\n" for _, line in sorted(lines))
            draft.write_text(text, encoding="utf-8", newline="\n")
            draft.replace(target)
        path.unlink()
        print(
            f"{batch_id}: saved {len(lines)} of {len(sent)} replies. "
            f"Cost about ${cost_usd(tokens_in, tokens_out):.2f} "
            f"({tokens_in:,} tokens in, {tokens_out:,} out)."
        )
        if cut_off:
            print(f"  {cut_off} stopped at the {MAX_TOKENS:,}-token limit.")
        for kind, count in sorted(failed.items()):
            print(f"  {count} {kind}: not stored and not charged; the next submit retries them.")
    if waiting:
        return 0
    left = ws.planned()
    print(f"Still to run: {describe(left)} Submit again." if left else "All puzzles are done.")
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m pipeline.evaluate")
    parser.add_argument("command", choices=["plan", "submit", "collect"])
    parser.add_argument(
        "--max-usd", type=float, default=3.0, help="refuse a batch that could cost more than this"
    )
    parser.add_argument("--yes", action="store_true", help="confirm spending on this batch")
    parser.add_argument("--type", help="only this round type, e.g. visual")
    parser.add_argument(
        "--pending", action="store_true", help="also puzzles that are not approved yet"
    )
    args = parser.parse_args(argv)
    ws = Workspace(PIPELINE_DIR, round_type=args.type, pending=args.pending)
    if args.command == "plan":
        runs = ws.planned()
        print(describe(runs) if runs else "Nothing left to run.")
        if ws.pending_files():
            print("A batch is on its way: run collect before you submit again.")
        return 0

    if args.command == "submit" and not args.yes:
        return submit(ws, None, max_usd=args.max_usd, yes=False)

    import anthropic

    submitting = args.command == "submit"
    # Never send a batch twice by itself: a lost reply may mean it was accepted.
    client = make_client(retries=0 if submitting else 2)
    try:
        if submitting:
            return submit(ws, client, max_usd=args.max_usd, yes=True)
        return collect(ws, client)
    except anthropic.AuthenticationError:
        print("The API key was not accepted. Check pipeline/.env.", file=sys.stderr)
    except anthropic.APIStatusError as error:
        print(f"Anthropic answered with an error ({error.status_code}): {error.message}")
        if submitting and error.status_code >= 500:
            print(MAYBE_SENT, file=sys.stderr)
    except anthropic.APIConnectionError:
        print("Could not reach Anthropic.", file=sys.stderr)
        if submitting:
            print(MAYBE_SENT, file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
