import pytest
from pydantic import ValidationError
from app.api.schemas.music_search import MusicSearchQuery
from app.domain.search import FilteredSearchResult
from app.services.search_filters import SearchFilterService

def test_valid_search_query():
    request = MusicSearchQuery(
        q="Yena",
        artist="Yena",
        min_duration_seconds=180,
        max_duration_seconds=300,
    )

    filters = request.to_filters()

    assert request.q == "Yena"
    assert filters.artist == "Yena"
    assert filters.min_duration_seconds == 180
    assert filters.max_duration_seconds == 300


def test_search_without_filters():
    request = MusicSearchQuery(q="Yena")

    assert request.to_filters().is_active is False


def test_empty_query_rejected():
    with pytest.raises(ValidationError):
        MusicSearchQuery(q="   ")


def test_invalid_duration_range_rejected():
    with pytest.raises(ValidationError):
        MusicSearchQuery(
            q="Yena",
            min_duration_seconds=300,
            max_duration_seconds=180,
        )


def test_negative_duration_rejected():
    with pytest.raises(ValidationError):
        MusicSearchQuery(
            q="Yena",
            min_duration_seconds=-1,
        )


def test_filtered_response_contract():
    request = MusicSearchQuery(
        q="Yena",
        artist="Yena",
    )

    result = SearchFilterService().apply(tracks=[], filters=request.to_filters())

    response = FilteredSearchResult.model_validate(result)

    assert response.candidate_count == 0
    assert response.matched_count == 0
    assert response.applied_filters.artist == "Yena"
    assert response.scope == "retrieved_candidates"
