import os
import httpx
from dotenv import load_dotenv

# Đọc API Key trong .env
load_dotenv()

API_KEY = os.getenv("YOUTUBE_DATA_API_KEY")

if not API_KEY:
    raise ValueError("Chưa cấu hình YOUTUBE_DATA_API_KEY trong .env")

# YouTube Data API v3
url = "https://www.googleapis.com/youtube/v3/search"

params = {
    "part": "snippet",
    "q": "Sơn Tùng M-TP",
    "type": "video",
    "maxResults": 5,
    "key": API_KEY,
}

print("Đang tìm kiếm nhạc trên YouTube...")

try:
    response = httpx.get(
        url,
        params=params,
        timeout=15
    )

    response.raise_for_status()
    data = response.json()

    print("\nKẾT QUẢ TÌM KIẾM:\n")

    count = 0
    for item in data.get("items", []):
        video_id = item.get("id", {}).get("videoId")

        # Bỏ qua kết quả không phải video
        if not video_id:
            print("Bỏ qua kết quả không có videoId")
            continue

        count += 1
        snippet = item.get("snippet", {})

        print(f"{count}. {snippet.get('title', 'Unknown')}")
        print(f"   Kênh: {snippet.get('channelTitle', 'Unknown')}")
        print(f"   URL: https://www.youtube.com/watch?v={video_id}")
        print("-" * 50)

except httpx.HTTPStatusError as error:
    print("YouTube API trả về HTTP:", error.response.status_code)
    print(error.response.text[:1000])

except httpx.RequestError as error:
    print("Không kết nối được YouTube:", error)
