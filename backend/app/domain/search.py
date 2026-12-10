from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator
from app.domain.track import Track

class SearchFilters(BaseModel):
    """Filtering conditions for music search results."""

    artist: str | None = None
    min_duration_seconds: int | None = Field(default=None, ge=0)
    max_duration_seconds: int | None = Field(default=None, ge=0)
    version: str | None = None

    @field_validator("artist", "version", mode="before")
    @classmethod
    def normalize_text(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value

    @model_validator(mode="after")
    def validate_duration_range(self) -> "SearchFilters":
        minimum = self.min_duration_seconds
        maximum = self.max_duration_seconds

        if (
            minimum is not None
            and maximum is not None
            and minimum > maximum):
            raise ValueError("min_duration_seconds must be <= max_duration_seconds")

        return self

    @property
    def is_active(self) -> bool:
        return any(
            value is not None
            for value in (
                self.artist,
                self.min_duration_seconds,
                self.max_duration_seconds,
                self.version,
            )
        )


class FilteredSearchResult(BaseModel):
    """Result of filtering retrieved catalog candidates."""

    tracks: list[Track] = Field(default_factory=list)
    candidate_count: int = Field(ge=0)
    matched_count: int = Field(ge=0)

    excluded_missing_metadata_count: int = Field(default=0, ge=0)
    available_artists: list[str] = Field(default_factory=list)
    available_versions: list[str] = Field(default_factory=list)

    applied_filters: SearchFilters = Field(default_factory=SearchFilters)
    warnings: list[str] = Field(default_factory=list)
    scope: Literal["retrieved_candidates"] = "retrieved_candidates"
