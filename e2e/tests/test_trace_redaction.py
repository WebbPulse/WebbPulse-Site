"""Unit checks that a failed case's report keeps the staging gate session out of public view."""

from __future__ import annotations

import json
import zipfile
from typing import TYPE_CHECKING

import pytest
from webbpulse.e2e.browser import TRACE_REDACTION_MARKER, redact_zip
from webbpulse.e2e.gate import COOKIE_NAMES, GateCookies

from tests.conftest import is_deployed_run, pytest_configure

if TYPE_CHECKING:
    import pathlib

FAKE_GATE: GateCookies = GateCookies(
    policy="ZmFrZS1wb2xpY3ktZm9yLXVuaXQtdGVzdHM_",
    signature="ZmFrZS1zaWduYXR1cmUtZm9yLXVuaXQtdGVzdHM~",
    key_pair_id="KFAKEKEYPAIRID0000",
    domain="staging.example.test",
    expires=1_900_000_000,
)


def fake_trace(path: pathlib.Path, gate: GateCookies) -> None:
    """Write a zip shaped like a Playwright trace whose network log carries the gate cookies.

    Args:
        path: Where the trace is written.
        gate: The gate session the recorded request sent.
    """
    header = "; ".join(f"{name}={value}" for name, value in gate.as_httpx_cookies().items())
    request = {"type": "resource-snapshot", "request": {"headers": [{"name": "cookie", "value": header}]}}
    cookies = {"type": "context-options", "cookies": gate.as_playwright_cookies()}
    with zipfile.ZipFile(path, "w") as trace:
        trace.writestr("trace.network", json.dumps(request) + "\n")
        trace.writestr("trace.trace", json.dumps(cookies) + "\n")


def test_redacted_trace_keeps_no_gate_cookie_value(tmp_path: pathlib.Path) -> None:
    """Scrubbing with the gate's values, as the `context` fixture does, leaves none of them."""
    raw = tmp_path / "raw.zip"
    scrubbed = tmp_path / "scrubbed.zip"
    fake_trace(raw, FAKE_GATE)

    changed = redact_zip(raw, scrubbed, (FAKE_GATE.policy, FAKE_GATE.signature, FAKE_GATE.key_pair_id))

    assert changed == 2
    with zipfile.ZipFile(scrubbed) as trace:
        contents = b"".join(trace.read(name) for name in trace.namelist())
    for value in (FAKE_GATE.policy, FAKE_GATE.signature, FAKE_GATE.key_pair_id):
        assert value.encode() not in contents
    for name in COOKIE_NAMES:
        assert f"{name}={TRACE_REDACTION_MARKER.decode()}".encode() in contents


def test_gate_cookie_repr_hides_policy_and_signature() -> None:
    """The gate session's repr, which a failure report can print, holds neither signed value."""
    shown = repr(FAKE_GATE)
    assert FAKE_GATE.policy not in shown
    assert FAKE_GATE.signature not in shown


@pytest.mark.parametrize(
    ("environ", "deployed"),
    [
        ({"E2E_ENVIRONMENT": "staging"}, True),
        ({"E2E_ENVIRONMENT": "production"}, True),
        ({}, True),
        ({"E2E_ENVIRONMENT": "local"}, False),
        ({"E2E_ENVIRONMENT": " Local "}, False),
    ],
)
def test_only_a_local_run_keeps_frame_values(environ: dict[str, str], deployed: bool) -> None:  # noqa: FBT001
    """Every run but an explicitly local one is treated as deployed and withholds values."""
    assert is_deployed_run(environ) is deployed


@pytest.mark.parametrize(("environment", "style", "showlocals"), [("staging", "short", False), ("local", "long", True)])
def test_configure_withholds_frame_values_only_off_local(
    pytestconfig: pytest.Config,
    monkeypatch: pytest.MonkeyPatch,
    environment: str,
    style: str,
    showlocals: bool,  # noqa: FBT001
) -> None:
    """A deployed run's long, value-printing tracebacks become short ones; a local run's stay."""
    monkeypatch.setenv("E2E_ENVIRONMENT", environment)
    monkeypatch.setattr(pytestconfig.option, "tbstyle", "long")
    monkeypatch.setattr(pytestconfig.option, "showlocals", True)
    monkeypatch.setattr(pytestconfig.option, "fulltrace", False)

    pytest_configure(pytestconfig)

    assert pytestconfig.option.tbstyle == style
    assert pytestconfig.option.showlocals is showlocals
