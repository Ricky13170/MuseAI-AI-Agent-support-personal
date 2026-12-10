
import pytest

from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.api.music import router, get_track_searcher
from app.domain.track import Track, TrackRef


class FakeTrackSearcher:
    """Test double replacing the real music catalog."""
    def __init__(self, tracks: list[Track]):
        self.tracks = tracks
        self.queries: list[str] = []

    async def search(self, query: str) -> list[Track]:
        self.queries.append(query)
        return list(self.tracks)


@pytest.fixture
def sample_tracks():
    return [
        Track(
            ref=TrackRef(provider="youtube", track_id="track-1"),
            title="Love Song A",
            artists=["IU"],
            duration_seconds=240,
            version="studio",
        ),
        Track(
            ref=TrackRef(provider="youtube", track_id="track-2"),
            title="Love Song B",
            artists=["BTS"],
            duration_seconds=180,
            version="live",
        ),
        Track(
            ref=TrackRef(provider="youtube", track_id="track-3"),
            title="Love Song C",
            artists=["IU", "SUGA"],
            duration_seconds=None,
            version=None,
        ),
    ]


@pytest.fixture
def api_client(sample_tracks):
    """
    Build an isolated FastAPI test application.

    Override the search dependency without calling external APIs.
    """
    app = FastAPI()
    app.include_router(router, prefix="/api")

    fake_searcher = FakeTrackSearcher(sample_tracks)
    app.dependency_overrides[get_track_searcher] = (lambda: fake_searcher)

    with TestClient(app) as client:
        yield client, fake_searcher

    app.dependency_overrides.clear()


def test_filter_by_artist(api_client):
    client, searcher = api_client

    response = client.get("/api/music/search", params={"q": "love", "artist": "IU"})

    assert response.status_code == 200

    data = response.json()

    assert data["candidate_count"] == 3
    assert data["matched_count"] == 2
    assert len(data["tracks"]) == 2
    assert searcher.queries == ["love"]

    assert [track["title"] for track in data["tracks"]] == ["Love Song A", "Love Song C"]


def test_filter_by_duration(api_client):
    client, _ = api_client

    response = client.get(
        "/api/music/search",
        params={
            "q": "love",
            "min_duration_seconds": 200,
            "max_duration_seconds": 300,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["matched_count"] == 1
    assert data["tracks"][0]["title"] == "Love Song A"
    assert data["excluded_missing_metadata_count"] == 1


def test_combined_filters(api_client):
    client, _ = api_client

    response = client.get(
        "/api/music/search",
        params={
            "q": "love",
            "artist": "IU",
            "min_duration_seconds": 200,
            "version": "studio",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["matched_count"] == 1
    assert data["tracks"][0]["title"] == "Love Song A"


def test_clear_filters(api_client):
    client, _ = api_client

    filtered_response = client.get(
        "/api/music/search",
        params={"q": "love", "artist": "IU"},
    )

    cleared_response = client.get(
        "/api/music/search",
        params={"q": "love"},
    )

    assert filtered_response.status_code == 200
    assert cleared_response.status_code == 200

    assert filtered_response.json()["matched_count"] == 2
    assert cleared_response.json()["matched_count"] == 3

    assert (
        cleared_response.json()["applied_filters"]["artist"]
        is None
    )


def test_missing_metadata_warning(api_client):
    client, _ = api_client

    response = client.get(
        "/api/music/search",
        params={
            "q": "love",
            "min_duration_seconds": 180,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["excluded_missing_metadata_count"] == 1
    assert len(data["warnings"]) == 1
    assert data["scope"] == "retrieved_candidates"


@pytest.mark.parametrize(
    "params",
    [
        {"q": "   "},
        {"q": "love", "min_duration_seconds": -1},
        {
            "q": "love",
            "min_duration_seconds": 300,
            "max_duration_seconds": 180,
        },
    ],
)
def test_invalid_query_does_not_call_searcher(
    api_client, params
):
    client, searcher = api_client

    response = client.get(
        "/api/music/search",
        params=params,
    )

    assert response.status_code == 422
    assert searcher.queries == []


def test_no_matching_tracks(api_client):
    client, _ = api_client

    response = client.get(
        "/api/music/search",
        params={
            "q": "love",
            "artist": "Unknown Artist",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["candidate_count"] == 3
    assert data["matched_count"] == 0
    assert data["tracks"] == []
