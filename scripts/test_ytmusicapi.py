 
from ytmusicapi import YTMusic

# Khởi tạo YouTube Music client
ytmusic = YTMusic()

# Các từ khóa kiểm thử
queries = [
    "Ronaldo",
    "Đen Vâu",
    "Sơn Tùng M-TP",
]

for query in queries:
    print(f"\n{'=' * 60}")
    print(f"SEARCH: {query}")
    print(f"{'=' * 60}")

    for category in ("songs", "videos"):
        print(f"\nCATEGORY: {category}")

        try:
            results = ytmusic.search(
                query=query,
                filter=category,
                limit=5,
            )

            if not results:
                print("No results found")
                continue

            for item in results:
                artists = ", ".join(
                    artist.get("name", "")
                    for artist in item.get("artists", [])
                )

                print({
                    "type": item.get("resultType"),
                    "title": item.get("title"),
                    "artists": artists,
                    "video_id": item.get("videoId"),
                    "duration": item.get("duration"),
                })

        except Exception as exc:
            print(f"Search failed: {exc}")
