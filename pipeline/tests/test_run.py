import subprocess
import sys
from datetime import date

import pytest

from pipeline import run as run_module
from pipeline.context import WeekContext, parse_iso_week
from pipeline.steps import STEPS

EXPECTED_ORDER = ["select", "render", "batch", "grade", "aggregate", "validate", "publish"]


def test_steps_run_in_the_documented_order():
    assert [step.name for step in STEPS] == EXPECTED_ORDER


def test_every_step_has_a_docstring_summary():
    for step in STEPS:
        assert step.summary and step.summary != step.name


@pytest.mark.parametrize("step", STEPS, ids=lambda step: step.name)
def test_every_step_is_still_a_stub(step):
    ctx = WeekContext.for_week("2026-W50", dry_run=False)
    with pytest.raises(NotImplementedError):
        step.run(ctx)


def test_parse_iso_week_returns_monday_to_sunday():
    assert parse_iso_week("2026-W50") == (date(2026, 12, 7), date(2026, 12, 13))
    assert parse_iso_week("2026-W53") == (date(2026, 12, 28), date(2027, 1, 3))


@pytest.mark.parametrize("value", ["2026-50", "2026W50", "2026-W5", "2026-W00", "2027-W53", ""])
def test_parse_iso_week_rejects_invalid_weeks(value):
    with pytest.raises(ValueError):
        parse_iso_week(value)


def test_dry_run_prints_the_plan_and_runs_no_step(monkeypatch, capsys):
    def fail(_ctx):
        raise AssertionError("a step ran during a dry run")

    monkeypatch.setattr(
        run_module,
        "STEPS",
        tuple(type(step)(name=step.name, summary=step.summary, run=fail) for step in STEPS),
    )

    assert run_module.main(["--week", "2026-W50", "--dry-run"]) == 0

    output = capsys.readouterr().out
    assert "2026-12-07 to 2026-12-13" in output
    positions = [output.index(f". {name}:") for name in EXPECTED_ORDER]
    assert positions == sorted(positions)


def test_a_real_run_stops_at_the_first_unimplemented_step(capsys):
    assert run_module.main(["--week", "2026-W50"]) == 1
    assert "'select' is not implemented yet" in capsys.readouterr().err


def test_an_invalid_week_is_rejected(capsys):
    assert run_module.main(["--week", "2026-W99", "--dry-run"]) == 2
    assert "not a valid ISO week" in capsys.readouterr().err


def test_module_entry_point_works():
    result = subprocess.run(
        [sys.executable, "-m", "pipeline.run", "--week", "2026-W50", "--dry-run"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert "select" in result.stdout
