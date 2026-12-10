import logging
import requests

from typing import Annotated, Protocol
from fastapi import APIRouter, Depends, HTTPException, Query
from ytmusicapi.exceptions import YTMusicError
from app.api.schemas.music_search import MusicSearchQueryParams
from app.domain.search import FilteredSearchResult
from app.domain.track import Track, TrackRef
from app.providers.youtube_music import YouTubeMusicProvider
from app.services.catalog import CatalogService
from app.services.search_filters import SearchFilterService


class TrackSearcher(Protocol):
    """Contract expected from the US-001 search implementation."""

    async def search(self, query: str) -> list[Track]:
        ...


def get_track_searcher() -> TrackSearcher:
    return CatalogService(YouTubeMusicProvider())


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/music",
    tags=["music"],
)


@router.get("/search", response_model=FilteredSearchResult)

async def search_music(
    query: MusicSearchQueryParams,
    searcher: Annotated[
        TrackSearcher,
        Depends(get_track_searcher),
    ],
) -> FilteredSearchResult:
    # STEP 1: Execute search
    try:
        tracks = await searcher.search(query.q)

    # STEP 2: Handle provider timeout
    except requests.exceptions.Timeout as error:
        raise HTTPException(
            status_code=504,
            detail="Music provider timed out. Please try again.",
        ) from error

    # STEP 3: Handle HTTP errors
    except requests.exceptions.HTTPError as error:
        status = (
            error.response.status_code
            if error.response is not None
            else None
        )

        if status in (403, 429):
            raise HTTPException(
                status_code=503,
                detail="Music provider unavailable or rate-limited.",
            ) from error

        raise HTTPException(
            status_code=502,
            detail="Music provider returned an error.",
        ) from error

    # STEP 4: Handle network errors
    except requests.exceptions.RequestException as error:
        raise HTTPException(
            status_code=502,
            detail="Cannot connect to music provider.",
        ) from error

    # STEP 5: Handle ytmusicapi errors
    except YTMusicError as error:
        logger.warning("YouTube Music error: %s", error)

        raise HTTPException(
            status_code=502,
            detail="Music provider returned an error.",
        ) from error

    filter_service = SearchFilterService()

    return filter_service.apply(
        tracks=tracks,
        filters=query.to_filters(),
    )


# US004 - Resolve playback reference

@router.get(
    "/tracks/{track_id}/playback",
    response_model=Track,
)
async def get_track_playback(track_id: str):

    try:
        provider = YouTubeMusicProvider()

        ref = TrackRef(
            provider="youtube_music",
            track_id=track_id,
        )

        track = await provider.get_track(ref)

        if track is None:
            raise HTTPException(
                status_code=404,
                detail="Track not found or unavailable.",
            )

        return track

    except requests.exceptions.Timeout as error:
        raise HTTPException(
            status_code=504,
            detail="Music provider timed out.",
        ) from error

    except requests.exceptions.HTTPError as error:
        status = (
            error.response.status_code
            if error.response is not None
            else None
        )

        raise HTTPException(
            status_code=503 if status in (403, 429) else 502,
            detail="Music provider unavailable.",
        ) from error

    except requests.exceptions.RequestException as error:
        raise HTTPException(
            status_code=502,
            detail="Cannot connect to music provider.",
        ) from error

    except YTMusicError as error:
        raise HTTPException(
            status_code=502,
            detail="Music provider returned an error.",
        ) from error


# US006 - Related tracks for continuous playback

@router.get(
    "/tracks/{track_id}/related",
    response_model=list[Track],
)
async def get_related_tracks(
    track_id: str,
    limit: int = Query(
        default=10,
        ge=1,
        le=25,
    ),
):

    if not track_id.strip():
        raise HTTPException(
            status_code=422,
            detail="A valid track ID is required.",
        )

    try:
        provider = YouTubeMusicProvider()

        tracks = await provider.get_related_tracks(
            track_id=track_id,
            limit=limit,
        )

        return tracks

    except requests.exceptions.Timeout as error:
        raise HTTPException(
            status_code=504,
            detail="Music provider timed out.",
        ) from error

    except requests.exceptions.HTTPError as error:

        status = (
            error.response.status_code
            if error.response is not None
            else None
        )

        raise HTTPException(
            status_code=503 if status in (403, 429) else 502,
            detail="Music provider unavailable.",
        ) from error

    except requests.exceptions.RequestException as error:
        raise HTTPException(
            status_code=502,
            detail="Cannot connect to music provider.",
        ) from error

    except YTMusicError as error:

        logger.warning(
            "Related tracks provider error: %s",
            error,
        )

        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve related tracks.",
        ) from error
