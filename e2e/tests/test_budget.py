"""Unit checks for the Site's page-budget request filter."""

from __future__ import annotations

from tests.budget import site_request_filter


def test_counts_reads_on_the_site_host() -> None:
    """The document and every asset the page loads from its own host are counted."""
    include = site_request_filter("https://webbpulse.com")
    assert include("GET", "https://webbpulse.com/")
    assert include("GET", "https://webbpulse.com/assets/index-abc123.js")
    assert include("HEAD", "https://webbpulse.com/og.png")


def test_ignores_other_hosts_and_writes() -> None:
    """Third-party hosts, sibling subdomains and non-read methods are not counted."""
    include = site_request_filter("https://staging.webbpulse.com")
    assert not include("GET", "https://webbpulse.com/")
    assert not include("GET", "https://fonts.example.com/font.woff2")
    assert not include("POST", "https://staging.webbpulse.com/report")
    assert not include("OPTIONS", "https://staging.webbpulse.com/")
