
import asyncio
import os

from dotenv import load_dotenv

from app.providers.youtube import YouTubeDataProvider


async def main():
    load_dotenv()

    api_key = os.getenv("YOUTUBE_DATA_API_KEY")

    provider = YouTubeDataProvider(api_key)

    tracks = await provider.search(
        query="Sơn Tùng M-TP",
        limit=5,
    )

    print(f"\nFound {len(tracks)} tracks\n")

    for index, track in enumerate(tracks, 1):
        print(f"{index}. {track.title}")
        print(f"   Artist/Channel: {track.artists}")
        print(f"   Provider: {track.ref.provider}")
        print(f"   Track ID: {track.ref.track_id}")
        print(f"   URL: {track.source_url}")
        print("-" * 50)


if __name__ == "__main__":
    asyncio.run(main())
