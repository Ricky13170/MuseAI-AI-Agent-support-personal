
"""YouTube Data API v3 provider."""

import httpx

from app.domain.track import Track, TrackRef
from app.providers.base import MusicProvider


BASE_URL = "https://www.googleapis.com/youtube/v3"


class YouTubeDataProvider(MusicProvider):

    def __init__(self, api_key: str):
        if not api_key:
            raise ValueError("YouTube API key is missing")
        self.api_key = api_key

    @staticmethod
    def to_track(
        item: dict,
        *,
        embeddable: bool = False,
    ) -> Track | None:
        video_id = item.get("id", {}).get("videoId")

        if not video_id:
            return None

        snippet = item.get("snippet", {})
        thumbnails = snippet.get("thumbnails", {})

        thumbnail = (
            thumbnails.get("high", {}).get("url")
            or thumbnails.get("medium", {}).get("url")
            or thumbnails.get("default", {}).get("url")
        )

        return Track(
            ref=TrackRef(
                provider="youtube",
                track_id=video_id,
            ),
            title=snippet.get("title", ""),
            artists=[snippet.get("channelTitle", "")],
            thumbnail_url=thumbnail,
            source_url=(
                f"https://www.youtube.com/watch?v={video_id}"
            ),
            duration_seconds=None,
            playback_available=embeddable,
            playback_ref=video_id if embeddable else None,
        )

    async def search(
        self,
        query: str,
        limit: int = 10,
    ) -> list[Track]:

        params = {
            "part": "snippet",
            "q": query,
            "type": "video",
            "maxResults": min(max(limit, 1), 50),
            "videoEmbeddable": "true",
            "key": self.api_key,
            "videoCategoryId": "10",
        }

        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(
                f"{BASE_URL}/search",
                params=params,
            )
            response.raise_for_status()

        data = response.json()
        tracks = []

        for item in data.get("items", []):
            track = self.to_track(item, embeddable=True)

            if track is not None:
                tracks.append(track)

        return tracks

    async def get_track(
        self,
        ref: TrackRef,
    ) -> Track | None:
        if ref.provider != "youtube":
            return None

        params = {
        "part": "snippet,status",
        "id": ref.track_id,
        "key": self.api_key,
    }

        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.get(
                f"{BASE_URL}/videos",
                params=params,
            )
            response.raise_for_status()

        items = response.json().get("items", [])

        if not items:
            return None

        item = items[0]
        item["id"] = {"videoId": ref.track_id}

        return self.to_track(
            item,
            embeddable=item.get("status", {}).get("embeddable") is True,
        )
