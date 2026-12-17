"""Import saved API runs into a database (``pnpm eval:import``).

    uv run python -m pipeline.evaluate_import [--yes]

Reads ``pipeline/results`` and calls no API. Answers to an older wording or
picture of a puzzle stay in the files but are not imported. The same paid runs
can go into the dev database and then, with ``--yes``, into production.
Re-running is safe.
"""

from __future__ import annotations

import argparse
from collections.abc import Iterable, Sequence
from datetime import datetime

from pipeline.api_runs import (
    DISPLAY_NAME,
    MODEL_ID,
    TIER,
    PackPuzzle,
    Record,
    load_pack,
    load_records,
)
from pipeline.evaluate import PIPELINE_DIR, Workspace
from pipeline.grading import GRADER_VERSION
from pipeline.manual.store import ModelRow, PostgresStore, PuzzleRef, RunRow, Store
from pipeline.manual_import import (
    ImportItem,
    ImportReport,
    check_environment,
    describe_database,
    import_rows,
    load_database_url,
)

PROVIDER = "anthropic"


def to_row(record: Record, puzzle: PuzzleRef) -> RunRow:
    parsed = record.parsed()
    return RunRow(
        puzzle_id=puzzle.id,
        model_id=record.requested_model,
        provider=PROVIDER,
        source="api_batch",
        # The API names the model that answered.
        model_id_verified=record.model == record.requested_model,
        settings={**record.settings, "grader_version": GRADER_VERSION},
        input_hash=record.input_hash,
        batch_id=record.batch_id,
        run_index=record.run_index,
        raw_response=record.text,
        parsed_answer=parsed.answer,
        parse_status=parsed.status,
        is_correct=None if parsed.answer is None else parsed.answer == puzzle.answer_key,
        run_at=datetime.fromisoformat(record.run_at),
        input_tokens=record.input_tokens,
        output_tokens=record.output_tokens,
    )


def current_only(
    records: Iterable[Record], pack: Iterable[PackPuzzle]
) -> tuple[list[Record], list[Record]]:
    """(answers to the puzzles as they are now, answers to older versions)."""
    now = {p.id: p.content_hash for p in pack}
    current: list[Record] = []
    older: list[Record] = []
    for record in records:
        (current if now.get(record.puzzle) == record.content_hash else older).append(record)
    return current, older


def import_records(store: Store, records: Iterable[Record]) -> ImportReport:
    model = ModelRow(MODEL_ID, PROVIDER, DISPLAY_NAME, TIER)
    return import_rows(
        store,
        [
            ImportItem(
                puzzle=r.puzzle,
                source=f"{r.batch_id} {r.puzzle} run {r.run_index + 1}",
                model=model,
                to_row=lambda puzzle, r=r: to_row(r, puzzle),
            )
            for r in records
        ],
    )


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m pipeline.evaluate_import")
    parser.add_argument("--yes", action="store_true", help="confirm a production database")
    args = parser.parse_args(argv)
    ws = Workspace(PIPELINE_DIR)
    records = load_records(ws.results)
    if records and not ws.pack.exists():
        print("No puzzles prepared. Run pnpm eval:import from the repository root.")
        return 1
    records, older = current_only(records, load_pack(ws.pack)) if records else ([], [])
    if older:
        names = ", ".join(sorted({r.puzzle for r in older}))
        print(f"Left out {len(older)} answer(s) to older or rejected versions of: {names}.")
    if not records:
        print("No saved runs to import. Submit and collect first.")
        return 1
    url = load_database_url()
    store = PostgresStore(url)
    try:
        environment = store.environment()
        print(f"Target: {describe_database(url)}, environment {environment or 'not set'}")
        check_environment(environment, yes=args.yes)
        report = import_records(store, records)
    finally:
        store.close()
    print(
        f"Imported {report.imported} run(s); {report.already_imported} already imported; "
        f"updated {report.updated_results} result aggregate(s)."
    )
    for source in report.edited_after_import:
        print(f"warning: {source} differs from the stored run, which was kept.")
    if report.frozen:
        print(f"skipped {len(report.frozen)} run(s): their day's par is already set.")
    for slug in sorted(set(report.unknown_puzzles)):
        print(f"warning: puzzle {slug} is not in the database; run pnpm puzzles:import first.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
