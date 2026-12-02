import asyncio
from unittest.mock import Mock

from app.providers.youtube_music import YouTubeMusicProvider


def test_ac3_preserves_distinct_recordings():
    provider = YouTubeMusicProvider.__new__(
        YouTubeMusicProvider
    )

    provider.client = Mock()

    provider.client.search.return_value = [
        {
            "resultType": "song",
            "videoId": "ID_001",
            "title": "Same Song",
            "artists": [{"name": "Same Artist"}],
        },
        {
            "resultType": "song",
            "videoId": "ID_002",
            "title": "Same Song",
            "artists": [{"name": "Same Artist"}],
        },
        {
            "resultType": "song",
            "videoId": "ID_001",
            "title": "Same Song",
            "artists": [{"name": "Same Artist"}],
        },
    ]

    tracks = asyncio.run(
        provider.search("Same Song", limit=10)
    )

    assert len(tracks) == 2

    assert [track.ref.track_id for track in tracks] == [
        "ID_001",
        "ID_002",
    ]

    assert all(
        track.title == "Same Song"
        for track in tracks
    )

    assert tracks[0].source_url != tracks[1].source_url