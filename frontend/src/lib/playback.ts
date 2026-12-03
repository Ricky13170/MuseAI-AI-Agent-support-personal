import type { Track } from './api'

export type PlaybackResult =
    | {
        available: true
        playbackRef: string
    }
    | {
        available: false
        message: string
        sourceUrl: string | null
    }

export function checkPlayback(track: Track): PlaybackResult {

    if (!track.playback_available || !track.playback_ref?.trim()) {
        return {
            available: false,
            message: 'In-app playback is not available for this track.',
            sourceUrl: track.source_url,
        }
    }

    return {
        available: true,
        playbackRef: track.playback_ref,
    }
}