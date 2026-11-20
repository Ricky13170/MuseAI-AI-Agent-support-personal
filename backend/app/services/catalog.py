
"""Music catalog service with SQLite cache."""

from app.domain.track import Track
from app.providers.base import MusicProvider
from app.services.search_cache import SearchCache


class CatalogService:
    def __init__(self, provider: MusicProvider):
        self.provider = provider
        self.cache = SearchCache()

    async def search(self, query: str) -> list[Track]:
        query = " ".join(query.strip().split())

        if not query:
            raise ValueError("Search query cannot be empty")

        limit = 10

        # STEP 1: Check Cache
        cached_tracks = self.cache.get(
            query=query,
            limit=limit,
        )

        if cached_tracks is not None:
            return cached_tracks

        # STEP 2: Cache MISS → Call YouTube
        tracks = await self.provider.search(
            query=query,
            limit=limit,
        )

        # STEP 3: Save results to Cache
        self.cache.set(
            query=query,
            tracks=tracks,
            limit=limit,
        )

        # STEP 4: Return tracks
        return tracks
