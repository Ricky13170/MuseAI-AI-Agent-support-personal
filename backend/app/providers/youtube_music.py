
"""YouTube Music catalog provider using ytmusicapi."""

import asyncio
from typing import Any

from ytmusicapi import YTMusic

from app.domain.track import Track, TrackRef
from app.providers.base import MusicProvider


class YouTubeMusicProvider(MusicProvider):
    """Search and retrieve music from YouTube Music."""

    PROVIDER_ID = "youtube_music"

    def __init__(self):
        self.client = YTMusic()

    @staticmethod
    def _thumbnail(item: dict[str, Any]) -> str | None:
        thumbnails = item.get("thumbnails") or []

        if not thumbnails:
            return None

        return thumbnails[-1].get("url")

    @staticmethod
    def _duration(item: dict[str, Any]) -> int | None:
        seconds = item.get("duration_seconds")

        if seconds is not None:
            try:
                return max(0, int(seconds))
            except (ValueError, TypeError):
                return None

        duration = item.get("duration")

        if not duration:
            return None

        try:
            parts = [int(part) for part in duration.split(":")]

            if not 1 <= len(parts) <= 3:
                return None

            total = 0

            for part in parts:
                total = total * 60 + part

            return total

        except (ValueError, AttributeError):
            return None

    def _normalize(self, item: dict[str, Any]) -> Track | None:
        video_id = item.get("videoId")
        title = item.get("title")

        if not video_id or not title:
            return None

        artists = [
            artist["name"]
            for artist in item.get("artists", [])
            if isinstance(artist, dict) and artist.get("name")
        ]

        return Track(
            ref=TrackRef(
                provider=self.PROVIDER_ID,
                track_id=video_id,
            ),
            title=title,
            artists=artists,
            thumbnail_url=self._thumbnail(item),
            source_url=(
                f"https://music.youtube.com/watch?v={video_id}"
            ),
            duration_seconds=self._duration(item),
            playback_available=False,
            playback_ref=None,
        )

    async def search(
        self,
        query: str,
        limit: int = 10,
    ) -> list[Track]:
        query = query.strip()

        if not query or limit <= 0:
            return []

        limit = min(limit, 50)

        results = await asyncio.to_thread(
            self.client.search,
            query=query,
            filter="songs",
            limit=limit,
        )

        tracks = []
        seen_ids = set()

        for item in results:
            if item.get("resultType") != "song":
                continue

            track = self._normalize(item)

            if track is None:
                continue

            if track.ref.track_id in seen_ids:
                continue

            seen_ids.add(track.ref.track_id)
            tracks.append(track)

            if len(tracks) >= limit:
                break

        return tracks

    async def get_track(
        self,
        ref: TrackRef,
    ) -> Track | None:
        if ref.provider != self.PROVIDER_ID:
            return None

        result = await asyncio.to_thread(
            self.client.get_song,
            ref.track_id,
        )

        details = result.get("videoDetails") or {}
        playability = result.get("playabilityStatus") or {}

        video_id = details.get("videoId")

        if (
            not video_id
            or video_id != ref.track_id
            or not details.get("title")
        ):
            return None

    # US004: Check playback eligibility
        playback_available = (
            playability.get("status") == "OK"
            and playability.get("playableInEmbed") is True
        )

        thumbnails = (
            details.get("thumbnail", {}).get("thumbnails", [])
        )

        thumbnail_url = (
            thumbnails[-1].get("url") if thumbnails else None
        )

        duration = details.get("lengthSeconds")

        try:
            duration_seconds = (
                max(0, int(duration))
                if duration is not None
                else None
            )
        except (ValueError, TypeError):
            duration_seconds = None

        author = details.get("author")

        return Track(
            ref=TrackRef(
                provider=self.PROVIDER_ID,
                track_id=video_id,
            ),
            title=details["title"],
            artists=[author] if author else [],
            thumbnail_url=thumbnail_url,
            source_url=(
                f"https://music.youtube.com/watch?v={video_id}"
            ),
            duration_seconds=duration_seconds,
            playback_available=playback_available,
            playback_ref=(
                video_id if playback_available else None
            ),
        )
