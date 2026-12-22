import type { Track } from '../lib/api'

export type PlayerStatus =
    | 'idle'
    | 'resolving'
    | 'loading'
    | 'ready'
    | 'playing'
    | 'paused'
    | 'buffering'
    | 'ended'
    | 'autoplay_blocked'
    | 'error'

export interface PlayerState {
    track: Track | null
    playbackRef: string | null
    status: PlayerStatus
    error: string | null
    requestId: number
    currentTime: number
    duration: number
}

export const initialPlayerState: PlayerState = {
    track: null,
    playbackRef: null,
    status: 'idle',
    error: null,
    requestId: 0,
    currentTime: 0,
    duration: 0,
}

export interface PlayerController {
    playVideo: () => void
    pauseVideo: () => void

    seekTo: (
        seconds: number,
        allowSeekAhead?: boolean
    ) => void

    getCurrentTime: () => number
    getDuration: () => number

    setVolume: (volume: number) => void
    getVolume: () => number
}