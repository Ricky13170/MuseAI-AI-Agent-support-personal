
"""SQLite Search Cache for MuseAI."""

import json
import sqlite3
import time
from pathlib import Path

from app.domain.track import Track


# backend/app/services/search_cache.py
# parents[2] = backend/
BACKEND_DIR = Path(__file__).resolve().parents[2]

DB_PATH = BACKEND_DIR / "data" / "search_cache.sqlite3"

CACHE_TTL = 300  # 5 minutes


class SearchCache:

    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(
            parents=True,
            exist_ok=True,
        )
        self._initialize()

    def _connect(self):
        return sqlite3.connect(
            self.db_path,
            timeout=10,
        )

    def _initialize(self):
        """Create the cache table if missing."""

        with self._connect() as conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS search_cache (
                    cache_key TEXT PRIMARY KEY,
                    results TEXT NOT NULL,
                    expires_at REAL NOT NULL
                )
            """)

    @staticmethod
    def normalize_query(query: str) -> str:
        """Normalize whitespace and casing."""
        return " ".join(query.split()).casefold()

    
    def _make_key(
        self,
        query: str,
        limit: int,
    ) -> str:
        """Build a cache key for YouTube Music searches."""

        normalized = self.normalize_query(query)

        return f"youtube_music:songs:{limit}:{normalized}"


    def get(
        self,
        query: str,
        limit: int = 10,
    ) -> list[Track] | None:
        """Return cached tracks or None."""

        key = self._make_key(query, limit)

        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT results, expires_at
                FROM search_cache
                WHERE cache_key = ?
                """,
                (key,),
            ).fetchone()

            if row is None:
                print("[CACHE MISS]", key)
                return None

            results_json, expires_at = row

            if expires_at <= time.time():
                conn.execute(
                    """
                    DELETE FROM search_cache
                    WHERE cache_key = ?
                    """,
                    (key,),
                )
                print("[CACHE EXPIRED]", key)
                return None

        tracks = [
            Track.model_validate(item)
            for item in json.loads(results_json)
        ]

        print("[CACHE HIT]", key)
        return tracks

    def set(
        self,
        query: str,
        tracks: list[Track],
        limit: int = 10,
    ):
        """Save search results with expiration."""

        key = self._make_key(query, limit)
        expires_at = time.time() + CACHE_TTL

        results_json = json.dumps(
            [
                track.model_dump(mode="json")
                for track in tracks
            ],
            ensure_ascii=False,
        )

        with self._connect() as conn:
            # Clean expired entries when writing.
            conn.execute(
                """
                DELETE FROM search_cache
                WHERE expires_at <= ?
                """,
                (time.time(),),
            )

            conn.execute(
                """
                INSERT OR REPLACE INTO search_cache
                (cache_key, results, expires_at)
                VALUES (?, ?, ?)
                """,
                (key, results_json, expires_at),
            )

        print("[CACHE SAVED]", key)
