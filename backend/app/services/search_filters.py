from app.domain.search import FilteredSearchResult, SearchFilters
from app.domain.track import Track

class SearchFilterService:
    """Filter normalized music tracks with available metadata"""
    def apply(self, tracks:list[Track], filters: SearchFilters) -> FilteredSearchResult:
        matched_tracks: list[Track] = []
        missing_metadata_count = 0
        available_artists = sorted({
            artist
            for track in tracks
            for artist in track.artists
        })

        available_versions = sorted({
            track.version
            for track in tracks
            if track.version is not None
        })

        for track in tracks:
            matches, missing_metadata = self._matches(
                track, filters
            )
            if matches:
                matched_tracks.append(track)
            elif missing_metadata:
                missing_metadata_count += 1
            
        warnings: list[str] = []

        if missing_metadata_count > 0:
            warnings.append(
                f"{missing_metadata_count} track could not be "
                "evaluated because required metadata was missing"
            )
        
        return FilteredSearchResult(
            tracks=matched_tracks,
            candidate_count=len(tracks),
            matched_count=len(matched_tracks),
            excluded_missing_metadata_count=missing_metadata_count,
            available_artists=available_artists,
            available_versions=available_versions,
            applied_filters=filters,
            warnings=warnings,
        )

    def _matches(self, track: Track, filters: SearchFilters) -> tuple[bool, bool]:
        """Returns:(matches, missing_metadata) """

        missing_metadata = False

        if filters.artist is not None:
            if not track.artists:
                missing_metadata = True
            elif not self._matches_artist(track, filters.artist):
                return False, False

        if (
            filters.min_duration_seconds is not None
            or filters.max_duration_seconds is not None
        ):
            if track.duration_seconds is None:
                missing_metadata = True
            elif not self._matches_duration(track, filters):
                return False, False

        if filters.version is not None:
            if track.version is None:
                missing_metadata = True
            elif track.version.casefold() != filters.version.casefold():
                return False, False

        if missing_metadata:
            return False, True

        return True, False

    @staticmethod
    def _matches_artist(track: Track, artist: str) -> bool:
        expected = artist.casefold()

        return any(
            expected in name.casefold()
            for name in track.artists
        )

    @staticmethod
    def _matches_duration(track: Track, filters: SearchFilters) -> bool:
        duration = track.duration_seconds

        if duration is None:
            return False

        if (
            filters.min_duration_seconds is not None
            and duration < filters.min_duration_seconds
        ):
            return False

        if (
            filters.max_duration_seconds is not None
            and duration > filters.max_duration_seconds
        ):
            return False

        return True
