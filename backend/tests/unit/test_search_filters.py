import pytest
from app.domain.search import SearchFilters
from app.domain.track import Track, TrackRef
from app.services.search_filters import SearchFilterService

@pytest.fixture
def tracks():
    return [
        Track(
            ref=TrackRef(provider="youtube", track_id="track-1"),
            title="Catch Catch",
            artists=["Yena"],
            duration_seconds=240,
            version="studio",
        ),
        Track(
            ref=TrackRef(provider="youtube", track_id="track-2"),
            title="Song B",
            artists=["BTS"],
            duration_seconds=180,
            version="live",
        ),
        Track(
            ref=TrackRef(
                provider="youtube",
                track_id="track-3"
            ),
            title="Song C",
            artists=["Yena", "SUGA"],
            duration_seconds=None,
            version=None,
        ),
    ]


@pytest.fixture
def service():
    return SearchFilterService()


def test_filter_by_artist(service, tracks):
    result = service.apply(tracks, SearchFilters(artist="Yena"))

    assert result.matched_count == 2
    assert [track.title for track in result.tracks] == ["Catch Catch", "Song C"]


def test_filter_by_duration(service, tracks):
    result = service.apply(
        tracks,
        SearchFilters(min_duration_seconds=200, max_duration_seconds=300)
    )

    assert result.matched_count == 1
    assert result.tracks[0].title == "Catch Catch"
    assert result.excluded_missing_metadata_count == 1


def test_filter_by_version(service, tracks):
    result = service.apply(
        tracks,
        SearchFilters(version="live")
    )

    assert result.matched_count == 1
    assert result.tracks[0].title == "Song B"


def test_combined_filters(service, tracks):
    result = service.apply(
        tracks,
        SearchFilters(artist="Yena", min_duration_seconds=200, version="studio")
    )

    assert result.matched_count == 1
    assert result.tracks[0].title == "Catch Catch"


def test_missing_metadata_warning(service, tracks):
    result = service.apply(
        tracks,
        SearchFilters(min_duration_seconds=180)
    )

    assert result.excluded_missing_metadata_count == 1
    assert len(result.warnings) == 1


def test_clear_filters_restores_results(service, tracks):
    filtered = service.apply(tracks, SearchFilters(artist="Yena"))
    restored = service.apply(tracks, SearchFilters())

    assert filtered.matched_count == 2
    assert restored.matched_count == 3
    assert restored.tracks == tracks


def test_filter_does_not_mutate_tracks(service, tracks):
    original_titles = [track.title for track in tracks]

    service.apply(tracks, SearchFilters(artist="Yena"))
    assert [track.title for track in tracks] == original_titles


def test_empty_tracks(service):
    result = service.apply([], SearchFilters(artist="Yena"))

    assert result.candidate_count == 0
    assert result.matched_count == 0
    assert result.tracks == []


def test_available_filter_options(service, tracks):
    result = service.apply(tracks, SearchFilters())
    assert result.available_artists == ["BTS", "SUGA", "Yena"]
    assert result.available_versions == ["live", "studio"]
