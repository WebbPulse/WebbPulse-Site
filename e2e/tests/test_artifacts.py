"""Unit checks that browser traces stay out of the uploaded e2e artifacts."""

from __future__ import annotations

import pathlib

from webbpulse.e2e.browser import DEFAULT_ARTIFACTS_DIR

E2E_ROOT: pathlib.Path = pathlib.Path(__file__).resolve().parent.parent


def test_browser_artifacts_dir_is_outside_the_uploaded_folder(browser_artifacts_dir: pathlib.Path) -> None:
    """Traces and screenshots land outside `e2e/`, so the workflow's upload never sees them."""
    resolved = browser_artifacts_dir.resolve()
    assert resolved.is_dir()
    assert not resolved.is_relative_to(E2E_ROOT)
    assert not resolved.is_relative_to(pathlib.Path.cwd().resolve() / DEFAULT_ARTIFACTS_DIR)
