import pytest
from pydantic import ValidationError
from app.domain.search import SearchFilters, FilteredSearchResult

def test_create_empty_filters():
    filters = SearchFilters()

    assert filters.artist is None
    assert filters.version is None
    assert filters.is_active is False

def test_create_valid_filters():
    filters = SearchFilters(
        artist="Yena",
        min_duration_seconds= 100, 
        max_duration_seconds=300
    )

    assert filters.artist == "Yena"
    assert filters.min_duration_seconds == 100
    assert filters.max_duration_seconds == 300
    assert filters.is_active is True

def test_normalize_optional_text():
    filters = SearchFilters(
        artist="  Yena  ",
        version="  "
    )

    assert filters.artist == "Yena"
    assert filters.version is None

def test_invalid_duration_range():
    with pytest.raises(ValidationError):
        SearchFilters(
            min_duration_seconds=300,
            max_duration_seconds=180
        )


def test_negative_duration():
    with pytest.raises(ValidationError):
        SearchFilters(min_duration_seconds=-10)


def test_empty_search_result():
    result = FilteredSearchResult(
        candidate_count=0,
        matched_count=0
    )

    assert result.tracks == []
    assert result.warnings == []
    assert result.scope == "retrieved_candidates"