import type { LyricsResponse } from '../types/lyrics'
import type { SearchFilters, FilteredSearchResult } from '../types/search'

export type HealthResponse = {
    status: string
    app: string
    stage: string
}

// Định danh bài hát theo provider
export interface TrackRef {
    provider: string
    track_id: string
}

// Dữ liệu bài hát do FastAPI trả về
export interface Track {
    ref: TrackRef
    title: string
    artists: string[]
    thumbnail_url: string | null
    source_url: string | null
    duration_seconds: number | null
    version?: string | null
    playback_available: boolean
    playback_ref: string | null
}

// Xử lý HTTP response
async function handle<T>(res: Response): Promise<T> {
    if (!res.ok) {
        let message = `HTTP ${res.status}`

        try {
            const data: unknown = await res.json()

            if (
                data &&
                typeof data === 'object' &&
                'detail' in data
            ) {
                const detail = (data as {
                    detail?: unknown
                }).detail

                if (typeof detail === 'string') {
                    message = detail
                }
            }
        } catch {
            // Response không phải JSON
        }

        throw new Error(message)
    }

    return res.json() as Promise<T>
}

// Health API - giữ nguyên
export async function getHealth(): Promise<HealthResponse> {
    return handle<HealthResponse>(
        await fetch('/api/health')
    )
}

// F001 - US001: Search Music
export async function searchCatalog(
    query: string,
    signal?: AbortSignal
): Promise<Track[]> {

    const normalized = query.trim()

    if (!normalized) {
        throw new Error(
            'Enter a song, artist, or keyword first.'
        )
    }

    const response = await fetch(
        '/api/music/search?q=' +
        encodeURIComponent(normalized),
        { signal }
    )

    const result = await handle<FilteredSearchResult>(response)
    return result.tracks
}


export async function searchCatalogFiltered(
    query: string,
    filters: SearchFilters,
    signal?: AbortSignal
): Promise<FilteredSearchResult> {
    const normalized = query.trim()

    // Prevent empty search requests.
    if (!normalized) {
        throw new Error('Enter a song, artist, or keyword first.')
    }

    // Build HTTP query parameters.
    const params = new URLSearchParams()
    params.set('q', normalized)

    if (filters.artist?.trim()) {
        params.set('artist', filters.artist.trim())
    }

    if (filters.min_duration_seconds !== null) {
        params.set('min_duration_seconds', String(filters.min_duration_seconds))
    }

    if (filters.max_duration_seconds !== null) {
        params.set('max_duration_seconds', String(filters.max_duration_seconds))
    }

    if (filters.version?.trim()) {
        params.set('version', filters.version.trim())
    }

    const response = await fetch(
        `/api/music/search?${params.toString()}`,
        { signal }
    )

    return handle<FilteredSearchResult>(response)
}


// Agent API - giữ nguyên
export async function sendAgentMessage(
    message: string,
    session_id: string
): Promise<unknown> {
    return handle<unknown>(
        await fetch('/api/agent/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message,
                session_id
            })
        })
    )
}
// F002 - US004: Resolve playback reference
export async function getTrackPlayback(
    trackId: string,
    signal?: AbortSignal
): Promise<Track> {

    const response = await fetch(
        `/api/music/tracks/${encodeURIComponent(trackId)}/playback`,
        { signal }
    )

    return handle<Track>(response)
}

// F002 - US006: Retrieve related tracks

export async function getRelatedTracks(
    trackId: string,
    limit: number = 10,
    signal?: AbortSignal
): Promise<Track[]> {

    const response = await fetch(
        `/api/music/tracks/${encodeURIComponent(trackId)}` +
        `/related?limit=${encodeURIComponent(limit)}`,
        { signal }
    )

    return handle<Track[]>(response)
}
export async function getTrackLyrics(
    trackId: string,
    signal?: AbortSignal
): Promise<LyricsResponse> {

    const response = await fetch(

        `/api/music/tracks/${encodeURIComponent(trackId)}/lyrics`,

        { signal }

    )

    return handle<LyricsResponse>(response)
}