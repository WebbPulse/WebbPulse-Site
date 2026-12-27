"""Page-load measurements for the Site's public pages, recorded for the shared page-budget gate.

Each case opens a page cold through the `page_budget` fixture from
`webbpulse.e2e.page_budget`, which throttles the browser to the shared `slow4g` profile,
waits for the page's ready marker and appends one JSON line per load to
`PERF_RESULTS_PATH`. The shared e2e workflow holds the medians to `page-budget.json`. No
case signs in: the Site has no accounts, and on staging the context carries the minted
access gate session instead.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

if TYPE_CHECKING:
    from collections.abc import Iterator

    from playwright.sync_api import Browser, BrowserContext
    from webbpulse.e2e import E2EEnvironment
    from webbpulse.e2e.gate import GateCookies
    from webbpulse.e2e.page_budget import PageBudgetHarness

HOME_READY_TEXT = "WebbPulse builds and runs software products."


@pytest.fixture
def budget_context(
    browser: Browser, e2e_env: E2EEnvironment, gate_cookies: GateCookies | None
) -> Iterator[BrowserContext]:
    """A desktop-sized context on the Site origin with no tracing, gated where staging is.

    Args:
        browser: The run's browser.
        e2e_env: The parsed environment, for the web origin.
        gate_cookies: The minted gate session, None where there is no gate.

    Yields:
        The browser context, closed after the case.
    """
    context = browser.new_context(base_url=e2e_env.web_base_url, viewport={"width": 1440, "height": 900})
    if gate_cookies is not None:
        context.add_cookies(gate_cookies.as_playwright_cookies())  # pyright: ignore[reportArgumentType]
    try:
        yield context
    finally:
        context.close()


def test_home_page_load_is_measured(page_budget: PageBudgetHarness, budget_context: BrowserContext) -> None:
    """The landing page loads to its headline and records every run for the gate."""
    reports = page_budget.record(budget_context, "/", HOME_READY_TEXT, name="home")
    assert all(report.request_count > 0 for report in reports)
