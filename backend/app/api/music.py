from typing import Annotated
from fastapi import APIRouter, Depends
from app.api.schemas.music_search import MusicSearchQueryParams
from app.domain.search import FilteredSearchResult
from app.domain.track import Track
from app.services.search_filters import SearchFilterService

router = APIRouter(prefix="/api/music", tags=["Music"])

async def get_search_candidates(q: str) -> list[Track]:
    raise NotImplementedError("Music catalog search integration is pending")

@router.get("/search", response_model=FilteredSearchResult)

async def search_music(
        query: MusicSearchQueryParams,
        tracks: Annotated[list[Track], Depends(get_search_candidates)]
    ) -> FilteredSearchResult:
    
    return SearchFilterService().apply(
        tracks=tracks,
        filters=query.to_filters(),
    )
