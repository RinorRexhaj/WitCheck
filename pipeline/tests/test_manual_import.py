from contextlib import contextmanager
from datetime import date
from pathlib import Path

import pytest

from pipeline.aggregation import GradedRun, aggregate
from pipeline.grading import GRADER_VERSION, parse_answer
from pipeline.manual.results import (
    ResultFileError,
    parse_front_matter,
    parse_result_file,
    read_results,
)
from pipeline.manual.store import MemoryStore, PostgresStore, PuzzleRef
from pipeline.manual_import import (
    check_environment,
    describe_database,
    import_runs,
    model_id_for,
    resolve_database,
)

FIXTURE = Path(__file__).parent / "fixtures" / "result_template.md"
KEYS = ("A", "B", "C")


# ---------- grading ----------


@pytest.mark.parametrize(
    ("reply", "expected"),
    [
        ("Reasoning...\nFinal answer: B", ("parsed", "B")),
        ("**Final Answer:** (c)", ("parsed", "C")),
        ("final answer - A.", ("parsed", "A")),
        ("The final answer is B", ("parsed", "B")),
        ("Final answer: A\n...wait, actually\nFinal answer: C", ("parsed", "C")),
        ("B", ("parsed", "B")),
        ("**B**", ("parsed", "B")),
        ("I think it is probably B or C.", ("unparseable", None)),
        ("Final answer: D", ("unparseable", None)),
        ("Final answer: Clockwise", ("unparseable", None)),
        ("", ("unparseable", None)),
        # The article "a" is not option A (code review H1).
        ("My final answer is a tie between B and C.", ("unparseable", None)),
        ("Final answer: an odd one, so C", ("unparseable", None)),
        ("Final answer: a", ("parsed", "A")),
        ("Final answer: b.", ("parsed", "B")),
        ("Final answer: (c)", ("parsed", "C")),
        ("Final answer: A.", ("parsed", "A")),
        ("**Final answer:** **B**", ("parsed", "B")),
        ("Final answer: Option C", ("parsed", "C")),
        ("Final answer: C is the only one that turns", ("parsed", "C")),
        # Two options are ambiguous.
        ("Final answer: A or B", ("unparseable", None)),
        ("Final answer: B/C", ("unparseable", None)),
        ("Final answer: (A) and (C)", ("unparseable", None)),
        # The last clause decides, even when it is unclear.
        ("Final answer: B\nHmm, final answer: a tie", ("unparseable", None)),
    ],
)
def test_parse_answer(reply, expected):
    parsed = parse_answer(reply, KEYS)
    assert (parsed.status, parsed.answer) == expected


def test_refusals_are_never_graded():
    parsed = parse_answer("Final answer: A", KEYS, refused=True)
    assert (parsed.status, parsed.answer) == ("refused", None)


# ---------- aggregation ----------


def test_aggregate_counts_and_modal_wrong_answer():
    runs = [
        GradedRun("parsed", "A", True),
        GradedRun("parsed", "B", False),
        GradedRun("parsed", "C", False),
        GradedRun("parsed", "C", False),
        GradedRun("unparseable", None, None),
        GradedRun("refused", None, None),
    ]
    result = aggregate(runs)
    assert (result.runs, result.correct, result.unparseable, result.refused) == (6, 1, 1, 1)
    assert result.modal_wrong_answer == "C"
    assert result.graded == 4
    assert result.pass_rate == pytest.approx(1 / 4)
    assert aggregate([GradedRun("refused", None, None)]).pass_rate is None


def test_modal_wrong_answer_ties_break_alphabetically_and_none_when_all_right():
    tie = [GradedRun("parsed", "C", False), GradedRun("parsed", "B", False)]
    assert aggregate(tie).modal_wrong_answer == "B"
    assert aggregate([GradedRun("parsed", "A", True)]).modal_wrong_answer is None


# ---------- result files ----------


def write_result(root: Path, *, chat=1, reply="Thinking...\nFinal answer: B", **overrides) -> Path:
    fields = {
        "puzzle": "physics-gears-row-0001",
        "model_label": "opus-5.5",
        "tier": "flagship",
        "app": "claude.ai",
        "model_shown": "Claude Opus 5.5",
        "model_id": "",
        "settings_shown": "extended thinking on",
        "memory": "off",
        "refused": "no",
        "chat": str(chat),
        "date": "2026-12-08",
        **overrides,
    }
    folder = root / fields["model_label"]
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{fields['puzzle']}__chat{fields['chat']}.md"
    front = "\n".join(f"{key}: {value}" for key, value in fields.items())
    path.write_text(f"---\n{front}\n---\n{reply}\n", encoding="utf-8")
    return path


def test_the_pack_template_parses_and_counts_as_not_yet_filled():
    # The same text the TypeScript pack writes (pinned by scripts/lib/result-template.test.ts).
    fields, body = parse_front_matter(FIXTURE.read_text(encoding="utf-8"))
    assert fields["puzzle"] == "physics-gears-row-0001"
    assert fields["app"] == ""  # the comment is not part of the value
    assert fields["refused"] == "no"
    assert body == ""


def test_parse_result_file(tmp_path):
    run = parse_result_file(write_result(tmp_path))
    assert run is not None
    assert (run.puzzle, run.model_label, run.chat, run.run_date) == (
        "physics-gears-row-0001",
        "opus-5.5",
        1,
        date(2026, 12, 8),
    )
    assert run.reply.endswith("Final answer: B")


@pytest.mark.parametrize(
    ("overrides", "message"),
    [
        ({"app": ""}, "app is empty"),
        ({"tier": "huge"}, "tier must be"),
        ({"date": "yesterday"}, "bad chat number or date"),
        ({"refused": "maybe"}, "refused must be"),
    ],
)
def test_invalid_result_files_say_why(tmp_path, overrides, message):
    with pytest.raises(ResultFileError, match=message):
        parse_result_file(write_result(tmp_path, **overrides))


def test_file_name_must_match_front_matter(tmp_path):
    path = write_result(tmp_path)
    path.rename(path.with_name("physics-gears-row-0002__chat1.md"))
    _, errors, _ = read_results(tmp_path)
    assert errors and "must be" in errors[0][1]


# ---------- import ----------


def store_with_puzzle() -> MemoryStore:
    store = MemoryStore()
    store.puzzles["physics-gears-row-0001"] = PuzzleRef("p1", "B", KEYS)
    return store


def test_import_grades_inserts_and_aggregates(tmp_path):
    write_result(tmp_path, chat=1, reply="Final answer: B")
    write_result(tmp_path, chat=2, reply="Final answer: A")
    write_result(tmp_path, chat=3, reply="I would rather not.", refused="yes")
    runs, errors, empty = read_results(tmp_path)
    assert (len(runs), errors, empty) == (3, [], 0)

    store = store_with_puzzle()
    report = import_runs(store, runs, {"physics-gears-row-0001": "sha256:abc"})
    assert report.imported == 3
    stored = sorted(store.runs.values(), key=lambda r: r.run_index)
    assert [r.parse_status for r in stored] == ["parsed", "parsed", "refused"]
    assert [r.is_correct for r in stored] == [True, False, None]
    assert all(r.source == "manual_chat" and not r.model_id_verified for r in stored)
    assert stored[0].model_id == "manual:opus-5.5"
    assert stored[0].settings["system_prompt"] == "app default (unknown)"
    assert stored[0].settings["grader_version"] == GRADER_VERSION
    assert stored[0].input_hash == "sha256:abc"
    result = store.results[("p1", "manual:opus-5.5")]
    assert (result.runs, result.correct, result.refused, result.modal_wrong_answer) == (
        3,
        1,
        1,
        "A",
    )


def test_import_is_idempotent_and_never_changes_a_run(tmp_path):
    path = write_result(tmp_path, reply="Final answer: B")
    store = store_with_puzzle()
    runs, _, _ = read_results(tmp_path)
    assert import_runs(store, runs, {}).imported == 1

    again = import_runs(store, read_results(tmp_path)[0], {})
    assert (again.imported, again.already_imported) == (0, 1)

    path.write_text(
        path.read_text(encoding="utf-8").replace("Final answer: B", "Final answer: C"),
        encoding="utf-8",
    )
    edited = import_runs(store, read_results(tmp_path)[0], {})
    assert edited.edited_after_import == [str(path)]
    assert next(iter(store.runs.values())).parsed_answer == "B"


def test_a_model_id_shown_by_the_app_is_kept_but_not_trusted_as_the_key(tmp_path):
    run = parse_result_file(write_result(tmp_path, model_id="claude-opus-5-5"))
    assert run is not None
    assert model_id_for(run) == ("manual:opus-5.5", False)


def test_one_label_always_gives_one_aggregate(tmp_path):
    write_result(tmp_path, chat=1, reply="Final answer: B")
    write_result(tmp_path, chat=2, reply="Final answer: A", model_id="claude-opus-5-5")
    store = store_with_puzzle()
    import_runs(store, read_results(tmp_path)[0], {})
    assert list(store.results) == [("p1", "manual:opus-5.5")]
    assert store.results[("p1", "manual:opus-5.5")].runs == 2
    shown = sorted(str(r.settings["model_id_shown"]) for r in store.runs.values())
    assert shown == ["None", "claude-opus-5-5"]
    assert not any(r.model_id_verified for r in store.runs.values())


def test_unknown_puzzles_are_reported_not_imported(tmp_path):
    write_result(tmp_path)
    report = import_runs(MemoryStore(), read_results(tmp_path)[0], {})
    assert report.unknown_puzzles == ["physics-gears-row-0001"]
    assert report.imported == 0


# ---------- database guard ----------


def test_pipeline_url_wins_over_the_web_app_url():
    dev_local = {"DATABASE_URL_DIRECT": "postgres://dev"}
    assert resolve_database({"PIPELINE_DATABASE_URL": "postgres://x"}, dev_local) == "postgres://x"
    assert resolve_database({}, dev_local) == "postgres://dev"
    with pytest.raises(SystemExit, match="PIPELINE_DATABASE_URL"):
        resolve_database({}, {})


@pytest.mark.parametrize("environment", ["development", "test"])
def test_development_and_test_databases_import(environment):
    check_environment(environment, yes=False)


def test_production_imports_only_with_yes():
    with pytest.raises(SystemExit, match="--yes"):
        check_environment("production", yes=False)
    check_environment("production", yes=True)


@pytest.mark.parametrize("environment", [None, "", "staging"])
def test_a_database_without_a_marker_is_refused(environment):
    with pytest.raises(SystemExit, match="app_meta"):
        check_environment(environment, yes=True)


def test_describe_database_drops_credentials():
    url = "postgres://user:secret@db.example.co:5432/postgres"
    assert describe_database(url) == "db.example.co:5432/postgres"


class FakeConn:
    """Just enough of a psycopg connection to drive PostgresStore."""

    def __init__(self, row):
        self.row = row
        self.queries: list[str] = []
        self.in_transaction = False

    def execute(self, query, params=None):
        self.queries.append(query)
        return self

    def fetchone(self):
        return self.row

    @contextmanager
    def transaction(self):
        self.in_transaction = True
        yield
        self.in_transaction = False


def postgres_store(row) -> PostgresStore:
    store = object.__new__(PostgresStore)
    store._conn = FakeConn(row)  # type: ignore[attr-defined]
    return store


def test_postgres_store_reports_frozen_as_a_bool():
    assert postgres_store(None).is_frozen("p1", "m1") is False
    assert postgres_store((1,)).is_frozen("p1", "m1") is True


def test_postgres_store_transaction_is_a_context_manager():
    store = postgres_store(None)
    with store.transaction():
        assert store._conn.in_transaction  # type: ignore[attr-defined]


def test_postgres_store_connects_in_autocommit(monkeypatch):
    # With autocommit off, the environment read opens an implicit transaction,
    # the import's transaction() is only a savepoint, and close() rolls it back.
    import psycopg

    seen: dict[str, object] = {}

    def fake_connect(url, **kwargs):
        seen.update(kwargs)
        return FakeConn(None)

    monkeypatch.setattr(psycopg, "connect", fake_connect)
    PostgresStore("postgres://example")
    assert seen["autocommit"] is True


def test_postgres_store_reads_the_environment_marker():
    assert postgres_store(("production",)).environment() == "production"
    assert postgres_store(None).environment() is None


def test_runs_for_a_boss_whose_day_has_a_par_are_frozen(tmp_path):
    write_result(tmp_path, chat=1, reply="Final answer: B")
    store = store_with_puzzle()
    store.frozen.add(("p1", "manual:opus-5.5"))
    runs, _, _ = read_results(tmp_path)

    report = import_runs(store, runs, {})

    assert (report.imported, len(report.frozen)) == (0, 1)
    assert store.runs == {}
    assert store.results == {}


def test_other_models_on_a_frozen_puzzle_still_import(tmp_path):
    write_result(tmp_path, chat=1, reply="Final answer: B")
    store = store_with_puzzle()
    store.frozen.add(("p1", "manual:sonnet-5.5"))
    runs, _, _ = read_results(tmp_path)

    assert import_runs(store, runs, {}).imported == 1
