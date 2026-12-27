"""Which browser requests count toward the Site's page-load budget."""

from __future__ import annotations

from typing import TYPE_CHECKING
from urllib.parse import urlsplit

if TYPE_CHECKING:
    from webbpulse.e2e.page_budget import RequestFilter

COUNTED_METHODS: frozenset[str] = frozenset({"GET", "HEAD"})


def site_request_filter(origin: str) -> RequestFilter:
    """A request filter that counts the Site origin's own requests.

    The Site has no API, so the shared default, which counts calls to the API host, has
    nothing to count. What a static page loads from its own host is its document, script,
    stylesheet, font and image requests, so those are what this keeps.

    Args:
        origin: The deployed Site's origin, such as `https://webbpulse.com`.

    Returns:
        The filter.
    """
    host = urlsplit(origin).hostname or ""

    def is_site_request(method: str, url: str) -> bool:
        """Whether the request is a read the browser sent to the Site host.

        Args:
            method: The HTTP method.
            url: The request URL.

        Returns:
            True when the request is a GET or HEAD to the Site host.
        """
        return method.upper() in COUNTED_METHODS and urlsplit(url).hostname == host

    return is_site_request
