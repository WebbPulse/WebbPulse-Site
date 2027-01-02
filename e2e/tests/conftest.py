"""Fixtures for the post-deploy smoke of the company site.

The reusable e2e workflow sets the `E2E_*` variables and `webbpulse.e2e` parses them. The
site is static, so the run is the plugin's web-only shape: the workflow still requires an
`E2E_API_BASE_URL`, which the Site's Environments set to its own origin, and `e2e_env`
clears it before parsing so the plugin reads the run as having no API. Only the plugin's
modules a static site needs are registered, the gate, the browser and the page budget,
because the full `webbpulse.e2e` plugin loads the API suite's fixtures, which import
FastAPI. The gate cookies come from the shared `gate_cookies` fixture, which reads the
signing key from SSM itself so the key never reaches the workflow or a test report.
"""

from __future__ import annotations

import os
from typing import TYPE_CHECKING
from urllib.parse import urlsplit

import boto3
import httpx
import pytest
from _pytest.capture import CaptureManager
from webbpulse.e2e import NO_ENVIRONMENT_REASON, WEB_ONLY, E2EEnvironment, environment_for_collection
from webbpulse.e2e.masking import install_capture_manager
from webbpulse.e2e.reporting import withhold_frame_values

from tests.budget import site_request_filter
from tests.target import SiteTarget

if TYPE_CHECKING:
    from collections.abc import Iterator, Mapping

    from webbpulse.e2e.gate import GateCookies
    from webbpulse.e2e.page_budget import RequestFilter

pytest_plugins = ["webbpulse.e2e.gate", "webbpulse.e2e.browser", "webbpulse.e2e.page_budget"]

API_VARIABLES: tuple[str, ...] = ("E2E_API_BASE_URL", "E2E_API_ID", "E2E_ACCESS_LOG_GROUP")
LOCAL_ENVIRONMENT: str = "local"


def is_deployed_run(source: Mapping[str, str]) -> bool:
    """Whether this run targets a deployed environment, whose gate session is live.

    An unset `E2E_ENVIRONMENT` counts as deployed, as it does in the shared plugin, so a run
    that forgot to say which environment it targets still keeps values out of its report.

    Args:
        source: The process environment the workflow set.

    Returns:
        False only when `E2E_ENVIRONMENT` is `local`.
    """
    return source.get("E2E_ENVIRONMENT", "").strip().lower() != LOCAL_ENVIRONMENT


def pytest_configure(config: pytest.Config) -> None:
    """Mask the gate session in the Actions log and keep values out of a deployed run's tracebacks.

    The full `webbpulse.e2e` plugin does both itself, but the Site registers only its gate,
    browser and page budget modules, so it does them here. Without the capture manager,
    pytest captures the mask commands and the runner never sees them.

    Args:
        config: The pytest config, changed in place on a deployed run.
    """
    capture = config.pluginmanager.getplugin("capturemanager")
    install_capture_manager(capture if isinstance(capture, CaptureManager) else None)
    if is_deployed_run(os.environ):
        withhold_frame_values(config)


def pytest_unconfigure() -> None:
    """Forget the capture manager, which ends with the run."""
    install_capture_manager(None)


def web_only_environ(source: Mapping[str, str]) -> dict[str, str]:
    """The `E2E_*` environment as the plugin's web-only parse expects it.

    Args:
        source: The process environment the workflow set.

    Returns:
        A copy with `E2E_WEB_ONLY` set and the API variables cleared, or an empty mapping
        when `E2E_ENVIRONMENT` is unset, so an unconfigured shell still skips.
    """
    if not source.get("E2E_ENVIRONMENT", "").strip():
        return {}
    return {**source, WEB_ONLY: "true", **dict.fromkeys(API_VARIABLES, "")}


@pytest.fixture(scope="session")
def e2e_env() -> E2EEnvironment:
    """The deployed site's environment, parsed by the shared plugin as a web-only run.

    Returns:
        The parsed environment.
    """
    env = environment_for_collection(web_only_environ(os.environ))
    if env is None:
        pytest.skip(NO_ENVIRONMENT_REASON)
    return env


@pytest.fixture(scope="session")
def boto3_session(e2e_env: E2EEnvironment) -> boto3.Session:
    """One boto3 session for the run, pinned to the environment's region, for the gate mint.

    Args:
        e2e_env: The parsed environment.

    Returns:
        The session.
    """
    return boto3.Session(region_name=e2e_env.aws_region)


@pytest.fixture(scope="session")
def site(e2e_env: E2EEnvironment) -> SiteTarget:
    """The deployed site, from the environment's web origin and stage.

    Args:
        e2e_env: The parsed environment.

    Returns:
        The origin, hosts and environment of the deployed site.
    """
    origin = e2e_env.web_base_url
    host = urlsplit(origin).hostname or ""
    portfolio = "portfolio.webbpulse.com" if e2e_env.is_production else "staging.portfolio.webbpulse.com"
    return SiteTarget(
        environment=e2e_env.environment,
        origin=origin,
        host=host,
        www_host=f"www.{host}",
        portfolio_origin=f"https://{portfolio}",
    )


@pytest.fixture(scope="session")
def http(gate_cookies: GateCookies | None) -> Iterator[httpx.Client]:
    """A client that never follows redirects and sends the gate session when there is one.

    Args:
        gate_cookies: The minted gate session, None where there is no gate.

    Yields:
        The HTTP client, closed when the session ends.
    """
    values = gate_cookies.as_httpx_cookies() if gate_cookies is not None else {}
    headers = {"cookie": "; ".join(f"{name}={value}" for name, value in values.items())} if values else None
    with httpx.Client(follow_redirects=False, timeout=20.0, headers=headers) as client:
        yield client


@pytest.fixture(scope="session")
def page_budget_request_filter(site: SiteTarget) -> RequestFilter:
    """The Site origin's own requests, which the page budget counts in place of API calls.

    Args:
        site: The deployed site.

    Returns:
        The request filter.
    """
    return site_request_filter(site.origin)
