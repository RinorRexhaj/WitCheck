"""Where imported runs go: the shared Postgres database, or memory (tests).

Model runs are only ever inserted (the database also rejects updates);
``model_results`` aggregates are recomputed and upserted.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Protocol

from pipeline.aggregation import Aggregate, GradedRun


@dataclass(frozen=True)
class PuzzleRef:
    id: str
    answer_key: str
    option_keys: tuple[str, ...]


@dataclass(frozen=True)
class ModelRow:
    model_id: str
    provider: str
    display_name: str
    tier: str


@dataclass(frozen=True)
class RunRow:
    puzzle_id: str
    model_id: str
    provider: str
    source: str
    model_id_verified: bool
    settings: dict[str, Any]
    input_hash: str
    batch_id: str
    run_index: int
    raw_response: str
    parsed_answer: str | None
    parse_status: str
    is_correct: bool | None
    run_at: datetime
    # Unknown for manual chats.
    input_tokens: int | None = None
    output_tokens: int | None = None

    @property
    def key(self) -> tuple[str, str, str, int]:
        return (self.puzzle_id, self.model_id, self.batch_id, self.run_index)


class Store(Protocol):
    def puzzle(self, slug: str) -> PuzzleRef | None: ...
    def ensure_model(self, model: ModelRow) -> None: ...
    def existing_response(self, key: tuple[str, str, str, int]) -> str | None: ...
    def insert_run(self, run: RunRow) -> None: ...
    def graded_runs(self, puzzle_id: str, model_id: str) -> list[GradedRun]: ...
    def upsert_result(self, puzzle_id: str, model_id: str, result: Aggregate) -> None: ...
    def is_frozen(self, puzzle_id: str, model_id: str) -> bool: ...
    def environment(self) -> str | None: ...
    def transaction(self) -> Any: ...


@dataclass
class MemoryStore:
    """An in-memory store for tests."""

    puzzles: dict[str, PuzzleRef] = field(default_factory=dict)
    models: dict[str, ModelRow] = field(default_factory=dict)
    runs: dict[tuple[str, str, str, int], RunRow] = field(default_factory=dict)
    results: dict[tuple[str, str], Aggregate] = field(default_factory=dict)
    # (puzzle_id, model_id) pairs on a day where that model is the boss and the par is set.
    frozen: set[tuple[str, str]] = field(default_factory=set)
    # The app_meta environment marker (None: not set).
    env: str | None = "test"

    def puzzle(self, slug: str) -> PuzzleRef | None:
        return self.puzzles.get(slug)

    def ensure_model(self, model: ModelRow) -> None:
        self.models.setdefault(model.model_id, model)

    def existing_response(self, key: tuple[str, str, str, int]) -> str | None:
        run = self.runs.get(key)
        return run.raw_response if run else None

    def insert_run(self, run: RunRow) -> None:
        if run.key in self.runs:
            raise AssertionError("model runs are immutable")
        self.runs[run.key] = run

    def graded_runs(self, puzzle_id: str, model_id: str) -> list[GradedRun]:
        return [
            GradedRun(r.parse_status, r.parsed_answer, r.is_correct)  # type: ignore[arg-type]
            for r in self.runs.values()
            if r.puzzle_id == puzzle_id and r.model_id == model_id
        ]

    def upsert_result(self, puzzle_id: str, model_id: str, result: Aggregate) -> None:
        self.results[(puzzle_id, model_id)] = result

    def is_frozen(self, puzzle_id: str, model_id: str) -> bool:
        return (puzzle_id, model_id) in self.frozen

    def environment(self) -> str | None:
        return self.env

    @contextmanager
    def transaction(self) -> Iterator[None]:
        yield


class PostgresStore:
    """The shared database, through psycopg 3."""

    def __init__(self, url: str) -> None:
        import psycopg  # imported here so tests and dry runs need no database driver

        # Autocommit, so ``transaction()`` is a real BEGIN/COMMIT. Without it the
        # first read (``environment()``) opens an implicit transaction, the import's
        # ``transaction()`` becomes a savepoint inside it, and ``close()`` rolls
        # every insert back while the import reports success.
        self._conn = psycopg.connect(url, autocommit=True, prepare_threshold=None)

    def close(self) -> None:
        self._conn.close()

    def puzzle(self, slug: str) -> PuzzleRef | None:
        row = self._conn.execute(
            "select id::text, answer_key, options from puzzles where slug = %s", (slug,)
        ).fetchone()
        if row is None:
            return None
        return PuzzleRef(row[0], row[1], tuple(option["key"] for option in row[2]))

    def ensure_model(self, model: ModelRow) -> None:
        self._conn.execute(
            "insert into models (model_id, provider, display_name, tier) values (%s, %s, %s, %s) "
            "on conflict (model_id) do nothing",
            (model.model_id, model.provider, model.display_name, model.tier),
        )

    def existing_response(self, key: tuple[str, str, str, int]) -> str | None:
        row = self._conn.execute(
            "select raw_response from model_runs where puzzle_id = %s and model_id = %s "
            "and batch_id = %s and run_index = %s",
            key,
        ).fetchone()
        return row[0] if row else None

    def insert_run(self, run: RunRow) -> None:
        self._conn.execute(
            "insert into model_runs (puzzle_id, model_id, provider, source, model_id_verified, "
            "settings, input_hash, batch_id, run_index, raw_response, parsed_answer, parse_status, "
            "is_correct, run_at, input_tokens, output_tokens) "
            "values (%s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (
                run.puzzle_id,
                run.model_id,
                run.provider,
                run.source,
                run.model_id_verified,
                json.dumps(run.settings),
                run.input_hash,
                run.batch_id,
                run.run_index,
                run.raw_response,
                run.parsed_answer,
                run.parse_status,
                run.is_correct,
                run.run_at,
                run.input_tokens,
                run.output_tokens,
            ),
        )

    def graded_runs(self, puzzle_id: str, model_id: str) -> list[GradedRun]:
        rows = self._conn.execute(
            "select parse_status, parsed_answer, is_correct from model_runs "
            "where puzzle_id = %s and model_id = %s",
            (puzzle_id, model_id),
        ).fetchall()
        return [GradedRun(row[0], row[1], row[2]) for row in rows]

    def upsert_result(self, puzzle_id: str, model_id: str, result: Aggregate) -> None:
        self._conn.execute(
            "insert into model_results (puzzle_id, model_id, runs, correct, unparseable, refused, "
            "modal_wrong_answer, updated_at) values (%s, %s, %s, %s, %s, %s, %s, now()) "
            "on conflict (puzzle_id, model_id) do update set runs = excluded.runs, "
            "correct = excluded.correct, unparseable = excluded.unparseable, "
            "refused = excluded.refused, modal_wrong_answer = excluded.modal_wrong_answer, "
            "updated_at = now()",
            (
                puzzle_id,
                model_id,
                result.runs,
                result.correct,
                result.unparseable,
                result.refused,
                result.modal_wrong_answer,
            ),
        )

    def environment(self) -> str | None:
        """The database's own ``app_meta`` environment marker, if set."""
        row = self._conn.execute("select value from app_meta where key = 'environment'").fetchone()
        return row[0] if row else None

    def is_frozen(self, puzzle_id: str, model_id: str) -> bool:
        """True once a day with this puzzle has its par set and this model as boss."""
        row = self._conn.execute(
            "select 1 from daily_set_rounds r"
            " join daily_sets s on s.puzzle_day = r.puzzle_day"
            " where r.puzzle_id = %s and s.boss_model_id = %s"
            " and s.bot_par is not null limit 1",
            (puzzle_id, model_id),
        ).fetchone()
        return row is not None

    @contextmanager
    def transaction(self) -> Iterator[None]:
        with self._conn.transaction():
            yield
