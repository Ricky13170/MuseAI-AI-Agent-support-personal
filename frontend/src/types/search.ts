import type { Track } from '../lib/api'

export interface SearchFilters {
    artist: string | null
    min_duration_seconds: number | null
    max_duration_seconds: number | null
    version: string | null
}


export interface FilteredSearchResult {
    tracks: Track[]

    candidate_count: number
    matched_count: number

    excluded_missing_metadata_count: number

    available_artists: string[]
    available_versions: string[]

    applied_filters: SearchFilters
    warnings: string[]

    scope: 'retrieved_candidates'
}

export const EMPTY_SEARCH_FILTERS: SearchFilters = {
    artist: null,
    min_duration_seconds: null,
    max_duration_seconds: null,
    version: null,
}
