export interface LyricsLine {
    start_seconds: number
    end_seconds: number | null
    text: string
}

export type LyricsSource =
    | 'youtube_music'
    | 'lrclib'

export type LyricsStatus =
    | 'synced'
    | 'plain'
    | 'unavailable'
    | 'instrumental'

export interface LyricsResponse {
    track_id: string
    source: LyricsSource | null
    status: LyricsStatus
    lines: LyricsLine[]
    plain_lyrics: string | null
}

export type LyricsLoadingStatus =
    | 'idle'
    | 'loading'
    | 'success'
    | 'error'