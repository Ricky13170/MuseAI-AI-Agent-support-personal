
"""Integration tests for US-001 using YouTube Music."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
import requests

from fastapi.testclient import TestClient

from app.main import app
from app.api import music


@pytest.fixture
def mock_catalog(monkeypatch):
    """
    Mock CatalogService and YouTubeMusicProvider.

    No real YouTube Music requests.
    No SQLite Cache operations.
    """

    # Prevent real provider initialization
    monkeypatch.setattr(
        music,
        "YouTubeMusicProvider",
        lambda: object(),
    )

    # Mock asynchronous catalog search
    catalog = SimpleNamespace(
        search=AsyncMock()
    )

    # Replace CatalogService in API module
    monkeypatch.setattr(
        music,
        "CatalogService",
        lambda provider: catalog,
    )

    return catalog


def test_ac3_empty_results(mock_catalog):
    """
    Scenario A:
    Provider returns no tracks.

    Expected:
    HTTP 200 and an empty list.
    """

    mock_catalog.search.return_value = []

    client = TestClient(app)

    response = client.get(
        "/api/music/search",
        params={"q": "unknown music"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["tracks"] == []
    assert payload["candidate_count"] == 0
    assert payload["matched_count"] == 0

    mock_catalog.search.assert_awaited_once_with(
        "unknown music"
    )


def test_ac3_provider_timeout(mock_catalog):
    """
    Scenario B:
    YouTube Music provider times out.

    Expected:
    HTTP 504 and an error message.
    """

    mock_catalog.search.side_effect = (
        requests.exceptions.Timeout(
            "Provider did not respond"
        )
    )

    client = TestClient(app)

    response = client.get(
        "/api/music/search",
        params={"q": "Den Vau"},
    )

    assert response.status_code == 504

    assert response.json() == {
        "detail": (
            "Music provider timed out. "
            "Please try again."
        )
    }

    mock_catalog.search.assert_awaited_once_with(
        "Den Vau"
    )
