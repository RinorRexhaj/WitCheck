"""Import manual chat results into the database.

    uv run python -m pipeline.manual_import [--results ../pilot/results]
        [--manifest ../pilot/manifest.json] [--dry-run] [--yes]

The target database must carry an ``app_meta`` environment marker; a
production database also needs ``--yes``.

Grades every filled-in result file, inserts it as an immutable model run
(``source = manual_chat``), and recomputes ``model_results`` for the
affected puzzles and models. Re-running is safe: runs already imported are
skipped, and a result file edited after import is reported, never applied.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, time
from pathlib import Path
from urllib.parse import urlsplit

from pipeline.aggregation import aggregate
from pipeline.grading import GRADER_VERSION, parse_answer
from pipeline.manual.results import ManualRun, read_results
from pipeline.manual.store import ModelRow, PostgresStore, PuzzleRef, RunRow, Store

PROVIDERS = {
    "claude.ai": "anthropic",
    "chatgpt.com": "openai",
    "chat.openai.com": "openai",
    "gemini.google.com": "google",
}


@dataclass
class ImportReport:
    imported: int = 0
    already_imported: int = 0
    edited_after_import: list[str] = field(default_factory=list)
    unknown_puzzles: list[str] = field(default_factory=list)
    # Skipped: that model is the boss of a day with this puzzle and a par set.
    frozen: list[str] = field(default_factory=list)
    updated_results: int = 0


def model_id_for(run: ManualRun) -> tuple[str, bool]:
    """Every manual run of one label shares one model row and one aggregate.

    A model ID the tester copied from the app is kept in the run's settings
    (``model_id_shown``) but not trusted as the key or marked verified: it is
    tester-reported, and keying on it would split a label across rows.
    """
    return f"manual:{run.model_label}", False


def to_row(
    run: ManualRun, puzzle_id: str, answer_key: str, option_keys: tuple[str, ...], input_hash: str
) -> RunRow:
    parsed = parse_answer(run.reply, option_keys, refused=run.refused)
    model_id, verified = model_id_for(run)
    return RunRow(
        puzzle_id=puzzle_id,
        model_id=model_id,
        provider=PROVIDERS.get(run.app.lower(), run.app.lower()),
        source="manual_chat",
        model_id_verified=verified,
        settings={
            "reasoning": run.settings_shown or "app default",
            "max_tokens": None,
            "system_prompt": "app default (unknown)",
            # Which parser graded this run (pipeline/grading.py).
            "grader_version": GRADER_VERSION,
            "app": run.app,
            "model_shown": run.model_shown,
            "memory": run.memory,
            "chat": run.chat,
            "model_id_shown": run.model_id or None,
        },
        input_hash=input_hash,
        batch_id=f"manual:{run.model_label}",
        run_index=run.chat - 1,
        raw_response=run.reply,
        parsed_answer=parsed.answer,
        parse_status=parsed.status,
        is_correct=None if parsed.answer is None else parsed.answer == answer_key,
        run_at=datetime.combine(run.run_date, time(12, 0), tzinfo=UTC),
    )


@dataclass(frozen=True)
class ImportItem:
    """One run to store: where it came from, and how to build its row."""

    puzzle: str
    source: str
    model: ModelRow
    to_row: Callable[[PuzzleRef], RunRow]


def import_rows(store: Store, items: Iterable[ImportItem]) -> ImportReport:
    """Inserts new runs and recomputes the aggregates they touch, all or nothing."""
    report = ImportReport()
    touched: set[tuple[str, str]] = set()
    with store.transaction():
        for item in items:
            puzzle = store.puzzle(item.puzzle)
            if puzzle is None:
                report.unknown_puzzles.append(item.puzzle)
                continue
            row = item.to_row(puzzle)
            if store.is_frozen(row.puzzle_id, row.model_id):
                # The par was scored from the current results; new runs would
                # change the pass rates shown against it (DECISIONS 2026-12-08).
                report.frozen.append(item.source)
                continue
            existing = store.existing_response(row.key)
            if existing is not None:
                if existing != row.raw_response:
                    report.edited_after_import.append(item.source)
                else:
                    report.already_imported += 1
                continue
            store.ensure_model(item.model)
            store.insert_run(row)
            report.imported += 1
            touched.add((row.puzzle_id, row.model_id))
        for puzzle_id, model_id in sorted(touched):
            store.upsert_result(
                puzzle_id, model_id, aggregate(store.graded_runs(puzzle_id, model_id))
            )
            report.updated_results += 1
    return report


def import_runs(
    store: Store, runs: Sequence[ManualRun], input_hashes: dict[str, str]
) -> ImportReport:
    def item(run: ManualRun) -> ImportItem:
        model_id, _ = model_id_for(run)
        provider = PROVIDERS.get(run.app.lower(), run.app.lower())
        return ImportItem(
            puzzle=run.puzzle,
            source=str(run.path),
            model=ModelRow(model_id, provider, run.model_shown or run.model_label, run.tier),
            to_row=lambda puzzle: to_row(
                run,
                puzzle.id,
                puzzle.answer_key,
                puzzle.option_keys,
                input_hashes.get(run.puzzle, "unknown"),
            ),
        )

    return import_rows(store, [item(run) for run in runs])


ENVIRONMENTS = ("development", "test", "production")

# The dry run has no database to read each puzzle's options from (the manifest
# doesn't carry them), so it grades against the A-C every generator uses. The
# real import grades against each puzzle's own option keys.
DRY_RUN_KEYS = ("A", "B", "C")


def resolve_database(environ: dict[str, str], env_local: dict[str, str]) -> str:
    """The database to import into: ``PIPELINE_DATABASE_URL``, else the web
    app's ``DATABASE_URL_DIRECT`` (from the process or ../.env.local). Which
    kind of database it is comes from the database itself (check_environment).
    """
    url = (
        environ.get("PIPELINE_DATABASE_URL")
        or environ.get("DATABASE_URL_DIRECT")
        or env_local.get("DATABASE_URL_DIRECT", "")
    )
    if not url:
        raise SystemExit("Set PIPELINE_DATABASE_URL (or DATABASE_URL_DIRECT in ../.env.local).")
    return url


def describe_database(url: str) -> str:
    """``host:port/database`` of a connection string, without credentials."""
    parsed = urlsplit(url)
    return f"{parsed.hostname or '?'}{f':{parsed.port}' if parsed.port else ''}{parsed.path}"


def check_environment(environment: str | None, *, yes: bool) -> None:
    """Refuses unless the database's own marker allows importing (db/environment.ts).

    Development and test: always. Production: only with ``--yes``. No marker: never.
    """
    if environment not in ENVIRONMENTS:
        raise SystemExit(
            "Refusing to import: this database has no app_meta environment. Set it by "
            "hand in the database, e.g. insert into app_meta values "
            "('environment', 'development');"
        )
    if environment == "production" and not yes:
        raise SystemExit(
            "This is the production database. Check the target above, then run again with --yes."
        )


def load_database_url() -> str:
    env_file = Path(__file__).resolve().parents[3] / ".env.local"
    values: dict[str, str] = {}
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                key, _, value = line.partition("=")
                values[key.strip()] = value.strip()
    return resolve_database(dict(os.environ), values)


def main(argv: Sequence[str] | None = None) -> int:
    root = Path(__file__).resolve().parents[3]
    parser = argparse.ArgumentParser(prog="python -m pipeline.manual_import")
    parser.add_argument("--results", type=Path, default=root / "pilot" / "results")
    parser.add_argument("--manifest", type=Path, default=root / "pilot" / "manifest.json")
    parser.add_argument(
        "--dry-run", action="store_true", help="check files and grading without a database"
    )
    parser.add_argument(
        "--yes", action="store_true", help="confirm an import into a production database"
    )
    args = parser.parse_args(argv)

    runs, errors, empty = read_results(args.results)
    for path, message in errors:
        print(f"error: {path}: {message}", file=sys.stderr)
    if errors:
        print(f"{len(errors)} file(s) need fixing; nothing imported.", file=sys.stderr)
        return 1
    hashes: dict[str, str] = {}
    if args.manifest.exists():
        manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
        hashes = {p["id"]: p["inputHash"] for p in manifest["puzzles"]}

    print(f"{len(runs)} filled-in result file(s), {empty} still empty.")
    if args.dry_run:
        for run in runs:
            status = parse_answer(run.reply, DRY_RUN_KEYS, refused=run.refused).status
            print(f"  {run.model_label}/{run.puzzle} chat {run.chat}: {status}")
        return 0

    url = load_database_url()
    store = PostgresStore(url)
    try:
        environment = store.environment()
        print(f"Target: {describe_database(url)}, environment {environment or 'not set'}")
        check_environment(environment, yes=args.yes)
        report = import_runs(store, runs, hashes)
    finally:
        store.close()
    print(
        f"Imported {report.imported} run(s); {report.already_imported} already imported; "
        f"updated {report.updated_results} result aggregate(s)."
    )
    for path in report.edited_after_import:
        print(
            f"warning: {path} changed after it was imported; "
            "runs are immutable, so the change was not applied."
        )
    for path in report.frozen:
        print(
            f"skipped: {path}: its model is the boss of a day with this puzzle "
            "and that day's par is already set, so its results are frozen."
        )
    for slug in report.unknown_puzzles:
        print(f"warning: puzzle {slug} is not in the database; run pnpm puzzles:import first.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
