from typing import Annotated
from fastapi import Query
from pydantic import BaseModel, Field, model_validator
from app.domain.search import SearchFilters

class MusicSearchQuery(BaseModel):
    q: str = Field(min_length=1)

    artist: str | None = None
    min_duration_seconds: int | None = Field(default=None, ge=0)
    max_duration_seconds: int | None = Field(default=None, ge=0)
    version: str | None = None

    @model_validator(mode="after")
    def validate_query(self) -> "MusicSearchQuery":
        self.q = self.q.strip()

        if not self.q:
            raise ValueError("Search query must not be empty")

        self.to_filters()
        return self

    def to_filters(self) -> SearchFilters:
        return SearchFilters(
            artist=self.artist,
            min_duration_seconds=self.min_duration_seconds,
            max_duration_seconds=self.max_duration_seconds,
            version=self.version,
        )


MusicSearchQueryParams = Annotated[MusicSearchQuery, Query()]