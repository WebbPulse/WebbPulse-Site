"""The gate session's masks reach the GitHub Actions log under the Site's own pytest hooks."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

E2E_ROOT: Path = Path(__file__).resolve().parents[1]
PROBE_CONFTEST: str = "from tests.conftest import pytest_configure, pytest_unconfigure\n"
PROBE_CASE: str = """from webbpulse.e2e.masking import mask_in_runner_log


def test_mint():
    mask_in_runner_log("made-up-signature")


def test_later_failure():
    raise AssertionError("cookie made-up-signature")
"""


def test_a_mask_is_printed_before_a_later_failure_quotes_the_value(tmp_path: Path) -> None:
    """A passing case's mask command starts a line of the log, ahead of the value it hides.

    Args:
        tmp_path: The directory the probe suite is written to.
    """
    (tmp_path / "conftest.py").write_text(PROBE_CONFTEST)
    (tmp_path / "test_probe.py").write_text(PROBE_CASE)
    (tmp_path / "pytest.ini").write_text("[pytest]\n")
    kept = {name: value for name, value in os.environ.items() if not name.startswith(("E2E_", "PYTEST_"))}

    run = subprocess.run(  # noqa: S603
        [sys.executable, "-m", "pytest", "-p", "no:cacheprovider", str(tmp_path)],
        cwd=tmp_path,
        env={**kept, "GITHUB_ACTIONS": "true", "E2E_ENVIRONMENT": "staging", "PYTHONPATH": str(E2E_ROOT)},
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        timeout=60,
        check=False,
    )

    lines = run.stdout.splitlines()
    mask = "::add-mask::made-up-signature"
    quoted = [index for index, line in enumerate(lines) if "made-up-signature" in line and line != mask]
    assert "1 failed, 1 passed" in run.stdout
    assert mask in lines
    assert quoted
    assert lines.index(mask) < quoted[0]
