import json
from dataclasses import dataclass, field
from datetime import UTC, datetime
from types import SimpleNamespace
from typing import Any

import pytest

from pipeline.api_runs import (
    MAX_TOKENS,
    MODEL_ID,
    build_request,
    load_pack,
    load_records,
    runs_needed,
)
from pipeline.evaluate import Workspace, collect, load_api_key, submit
from pipeline.evaluate_import import current_only, import_records
from pipeline.manual.store import MemoryStore, PuzzleRef

ENDED = datetime(2026, 12, 16, 12, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    ("answers", "more"),
    [
        ([], 3),
        (["A"], 2),
        (["A", "A", "A"], 0),
        (["A", "A", "B"], 7),
        (["A", None, "A"], 1),  # an ungradable reply is replaced
        ([None] * 10, 0),  # but not for ever
        (["A", "B"] * 5, 0),
    ],
)
def test_runs_needed(answers, more):
    assert runs_needed(answers) == more


@dataclass
class FakeMessage:
    data: dict[str, Any]

    def model_dump(self, mode: str) -> dict[str, Any]:
        return self.data


@dataclass
class FakeBatches:
    """The three Batch API calls the runner makes."""

    reply: Any
    created: list[list[dict[str, Any]]] = field(default_factory=list)
    status: str = "ended"

    def create(self, requests):
        self.created.append(requests)
        return SimpleNamespace(id=f"msgbatch_{len(self.created)}")

    def retrieve(self, batch_id):
        return SimpleNamespace(
            processing_status=self.status,
            request_counts=SimpleNamespace(processing=1),
            ended_at=ENDED,
        )

    def results(self, batch_id):
        requests = self.created[int(batch_id.split("_")[1]) - 1]
        # Any order: results are matched by ID, never by position.
        return [
            SimpleNamespace(custom_id=r["custom_id"], result=self.reply(r["custom_id"]))
            for r in reversed(requests)
        ]


def message(text: str, stop_reason: str = "end_turn", model: str = MODEL_ID):
    return SimpleNamespace(
        type="succeeded",
        message=FakeMessage(
            {
                "id": "msg_1",
                "model": model,
                "stop_reason": stop_reason,
                "content": [
                    {"type": "thinking", "thinking": "", "signature": "secret-signature"},
                    {"type": "text", "text": text},
                ],
                "usage": {"input_tokens": 1000, "output_tokens": 2000},
            }
        ),
    )


def client_for(reply, status="ended"):
    batches = FakeBatches(reply, status=status)
    return SimpleNamespace(messages=SimpleNamespace(batches=batches)), batches


@pytest.fixture
def ws(tmp_path):
    work = tmp_path / "work"
    (work / "images").mkdir(parents=True)
    (work / "images" / "gears.png").write_bytes(b"png")
    write_pack(tmp_path)
    return Workspace(tmp_path)


def write_pack(root, content="v1"):
    def puzzle(slug, image):
        return {
            "id": slug,
            "prompt": f"Which way does {slug} turn?",
            "image": image,
            "optionKeys": ["A", "B", "C"],
            "inputHash": f"input-{slug}",
            "contentHash": f"{content}-{slug}",
            "roundType": "physics" if image else "altered_classic",
            "review": "approved",
        }

    pack = {"puzzles": [puzzle("gears", "images/gears.png"), puzzle("riddle", None)]}
    (root / "work" / "pack.json").write_text(json.dumps(pack), encoding="utf-8")


def test_a_request_is_only_the_picture_and_the_prompt(ws):
    gears, riddle = (next(r for r in ws.planned() if r.puzzle.id == s) for s in ("gears", "riddle"))
    request = build_request(gears)
    assert request["custom_id"] == "gears__0"
    params = request["params"]
    assert set(params) == {"model", "max_tokens", "thinking", "output_config", "messages"}
    assert params["model"] == "claude-haiku-5-5"
    assert params["output_config"] == {"effort": "medium"}  # its default, never lowered
    [turn] = params["messages"]
    assert [block["type"] for block in turn["content"]] == ["image", "text"]
    assert turn["content"][1]["text"] == "Which way does gears turn?"
    [only] = build_request(riddle)["params"]["messages"][0]["content"]
    assert only["type"] == "text"


def test_three_runs_each_then_more_only_where_they_disagree(ws, capsys):
    def reply(custom_id):
        puzzle, index = custom_id.split("__")
        return message(f"Final answer: {'B' if puzzle == 'gears' and index == '2' else 'A'}")

    client, batches = client_for(reply)
    assert submit(ws, client, max_usd=3, yes=True) == 0
    assert len(batches.created[0]) == 6
    assert collect(ws, client) == 0
    assert "7 runs on 1 puzzles" in capsys.readouterr().out

    submit(ws, client, max_usd=3, yes=True)
    assert [r["custom_id"] for r in batches.created[1]] == [f"gears__{i}" for i in range(3, 10)]
    collect(ws, client)
    assert "All puzzles are done." in capsys.readouterr().out
    submit(ws, client, max_usd=3, yes=True)
    assert len(batches.created) == 2


def test_never_pays_twice_for_a_batch_on_its_way(ws, capsys):
    client, batches = client_for(lambda _: message("Final answer: A"), status="in_progress")
    submit(ws, client, max_usd=3, yes=True)
    assert collect(ws, client) == 0
    assert "not ready" in capsys.readouterr().out
    assert submit(ws, client, max_usd=3, yes=True) == 1
    assert len(batches.created) == 1


def test_pending_puzzles_and_round_types_are_chosen_on_purpose(ws, tmp_path):
    path = tmp_path / "work" / "pack.json"
    pack = json.loads(path.read_text(encoding="utf-8"))
    pack["puzzles"][0]["review"] = "pending"
    path.write_text(json.dumps(pack), encoding="utf-8")

    def chosen(**options):
        return {r.puzzle.id for r in Workspace(tmp_path, **options).planned()}

    assert chosen() == {"riddle"}
    assert chosen(pending=True) == {"gears", "riddle"}
    assert chosen(pending=True, round_type="physics") == {"gears"}


def test_sends_nothing_without_yes(ws, capsys):
    client, batches = client_for(lambda _: message("Final answer: A"))
    assert submit(ws, client, max_usd=3, yes=False) == 1
    assert batches.created == [] and ws.pending_files() == []
    assert "6 runs on 2 puzzles" in capsys.readouterr().out


def test_refuses_a_batch_over_the_spending_limit(ws):
    client, batches = client_for(lambda _: message("Final answer: A"))
    assert submit(ws, client, max_usd=0.001, yes=True) == 1
    assert batches.created == []


def test_failed_requests_are_sent_again_and_never_stored(ws):
    def reply(custom_id):
        if custom_id == "gears__1":
            return SimpleNamespace(type="errored")
        return message("Final answer: A")

    client, _ = client_for(reply)
    submit(ws, client, max_usd=3, yes=True)
    collect(ws, client)
    assert len(load_records(ws.results)) == 5
    assert [r.puzzle.id for r in ws.planned()] == ["gears"]


def test_a_changed_puzzle_is_run_again(ws, tmp_path):
    client, _ = client_for(lambda _: message("Final answer: A"))
    submit(ws, client, max_usd=3, yes=True)
    collect(ws, client)
    assert ws.planned() == []
    write_pack(tmp_path, content="v2")
    assert len(ws.planned()) == 6


def collected(ws, reply):
    client, _ = client_for(reply)
    submit(ws, client, max_usd=3, yes=True)
    collect(ws, client)
    return load_records(ws.results)


def test_imports_verified_runs_with_everything_rule_3_asks_for(ws):
    records = collected(ws, lambda _: message("Because.\n\nFinal answer: B"))
    store = MemoryStore(puzzles={s: PuzzleRef(s, "B", ("A", "B", "C")) for s in ("gears",)})
    report = import_records(store, records)
    assert (report.imported, report.unknown_puzzles) == (3, ["riddle"] * 3)
    run = next(iter(store.runs.values()))
    assert (run.model_id, run.provider, run.source) == (MODEL_ID, "anthropic", "api_batch")
    assert run.model_id_verified is True
    assert (run.parsed_answer, run.is_correct) == ("B", True)
    assert run.raw_response == "Because.\n\nFinal answer: B"
    assert (run.input_tokens, run.output_tokens, run.run_at) == (1000, 2000, ENDED)
    assert run.settings["max_tokens"] == MAX_TOKENS
    assert run.settings["system_prompt"] is None
    assert "medium" in run.settings["reasoning"]
    assert store.models[MODEL_ID].display_name == "Haiku 5.5"
    # Again, or into a second database: nothing is added twice.
    assert import_records(store, records).already_imported == 3


def test_refusals_and_cut_off_replies_are_never_counted_as_wrong(ws):
    def reply(custom_id):
        if custom_id.endswith("__0"):
            return message("", stop_reason="refusal")
        if custom_id.endswith("__1"):
            return message("Let me think", stop_reason="max_tokens")
        return message("Final answer: A")

    store = MemoryStore(puzzles={"gears": PuzzleRef("gears", "A", ("A", "B", "C"))})
    import_records(store, collected(ws, reply))
    result = store.results[("gears", MODEL_ID)]
    assert (result.runs, result.correct, result.refused, result.unparseable) == (3, 1, 1, 1)


def test_another_model_answering_is_not_marked_verified(ws):
    records = collected(ws, lambda _: message("Final answer: A", model="claude-other"))
    store = MemoryStore(puzzles={"gears": PuzzleRef("gears", "A", ("A", "B", "C"))})
    import_records(store, records)
    assert {r.model_id_verified for r in store.runs.values()} == {False}


def test_runs_for_a_day_with_a_par_are_not_added(ws):
    records = collected(ws, lambda _: message("Final answer: A"))
    store = MemoryStore(puzzles={"gears": PuzzleRef("gears", "A", ("A", "B", "C"))})
    store.frozen.add(("gears", MODEL_ID))
    assert len(import_records(store, records).frozen) == 3
    assert store.runs == {}


def test_results_keep_the_reply_but_not_the_signatures(ws):
    collected(ws, lambda _: message("Final answer: A"))
    [path] = ws.results.glob("*.jsonl")
    text = path.read_text(encoding="utf-8")
    assert "secret-signature" not in text
    assert json.loads(text.splitlines()[0])["message"]["content"][1]["text"] == "Final answer: A"


def test_the_key_comes_from_the_env_file_and_a_missing_one_says_so(tmp_path):
    env = tmp_path / ".env"
    with pytest.raises(SystemExit, match="pipeline/.env"):
        load_api_key(env, {})
    env.write_text("# comment\nANTHROPIC_API_KEY=abc\n", encoding="utf-8")
    assert load_api_key(env, {}) == "abc"
    assert load_api_key(env, {"ANTHROPIC_API_KEY": "from-env"}) == "from-env"


def test_answers_to_an_older_version_of_a_puzzle_are_not_imported(ws, tmp_path):
    replies = iter([message("Final answer: B")] * 6 + [message("Final answer: A")] * 6)
    client, _ = client_for(lambda _: next(replies))
    for version in ("v1", "v2"):
        write_pack(tmp_path, content=version)
        submit(ws, client, max_usd=3, yes=True)
        collect(ws, client)
    records = load_records(ws.results)
    assert len(records) == 12

    current, older = current_only(records, load_pack(ws.pack))
    assert {r.content_hash for r in current} == {"v2-gears", "v2-riddle"}
    assert len(older) == 6
    store = MemoryStore(puzzles={"gears": PuzzleRef("gears", "A", ("A", "B", "C"))})
    import_records(store, current)
    result = store.results[("gears", MODEL_ID)]
    assert (result.runs, result.correct) == (3, 3)
    # A rejected puzzle is no longer in the pack: its answers stay out too.
    assert current_only(records, [])[0] == []
