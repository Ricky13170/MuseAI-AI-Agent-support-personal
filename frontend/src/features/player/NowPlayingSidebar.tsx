import type { RefObject } from 'react'

import { Icon } from '../../components/Icon'
import { YouTubePlayer } from './YouTubePlayer'

import type {
    PlayerState,
    PlayerStatus,
    PlayerController,
} from '../../types/player'

import './now-playing.css'

type PlaybackStatus = Exclude<
    PlayerStatus,
    'idle' | 'resolving' | 'error'
>

interface NowPlayingSidebarProps {
    state: PlayerState
    controllerRef: RefObject<PlayerController | null>

    onStatusChange: (
        id: number,
        status: PlaybackStatus
    ) => void

    onError: (
        id: number,
        message: string
    ) => void

    onProgress: (
        id: number,
        currentTime: number,
        duration: number
    ) => void
}

const statusLabels: Record<PlayerStatus, string> = {
    idle: 'Nothing playing',
    resolving: 'Checking playback...',
    loading: 'Loading player...',
    ready: 'Ready to play',
    playing: 'Playing',
    paused: 'Paused',
    buffering: 'Buffering...',
    ended: 'Playback ended',
    autoplay_blocked: 'Click play to continue',
    error: 'Playback failed',
}

function formatDuration(seconds: number | null) {
    if (seconds === null) return 'Unknown'

    return `${Math.floor(seconds / 60)}:${String(
        seconds % 60
    ).padStart(2, '0')}`
}

export function NowPlayingSidebar({
    state,
    controllerRef,
    onStatusChange,
    onError,
    onProgress,
}: NowPlayingSidebarProps) {
    const {
        track,
        playbackRef,
        status,
        error,
        requestId,
    } = state

    if (!track) return null

    return (
        <aside
            className="now-playing-sidebar"
            aria-label="Now Playing sidebar"
        >
            <div className="now-playing-header">
                <div>
                    <span className="now-playing-eyebrow">
                        YOUR MUSIC SPACE
                    </span>
                    <h2>Now Playing</h2>
                </div>

                <Icon name="music" size={21} />
            </div>

            {playbackRef && status !== 'error' && (
                <div className="now-playing-video">
                    <YouTubePlayer
                        videoId={playbackRef}
                        requestId={requestId}
                        controllerRef={controllerRef}
                        onStatusChange={onStatusChange}
                        onError={onError}
                        onProgress={onProgress}
                    />
                </div>
            )}

            <div className="now-playing-info">
                <h3>{track.title}</h3>
                <p>
                    {track.artists.join(', ')
                        || 'Unknown artist'}
                </p>
            </div>

            <div
                className={`now-playing-status ${status === 'autoplay_blocked'
                    ? 'is-autoplay-blocked'
                    : ''
                    }`}
                role="status"
                aria-live="polite"
            >
                <span className={`now-playing-dot ${status}`} />
                {statusLabels[status]}
            </div>

            {status === 'ready' && (
                <p className="now-playing-hint">
                    Press Play to start listening.
                </p>
            )}

            {status === 'autoplay_blocked' && (
                <p className="now-playing-hint is-autoplay-blocked">
                    Your browser blocked automatic playback.
                    Click Play to continue listening.
                </p>
            )}

            {error && (
                <div
                    className="now-playing-error"
                    role="alert"
                >
                    <Icon name="info" size={18} />
                    <span>{error}</span>
                </div>
            )}

            <div className="now-playing-details">
                <div>
                    <span>Duration</span>
                    <strong>
                        {formatDuration(
                            track.duration_seconds
                        )}
                    </strong>
                </div>

                <div>
                    <span>Provider</span>
                    <strong>
                        {track.ref.provider === 'youtube_music'
                            ? 'YouTube Music'
                            : track.ref.provider}
                    </strong>
                </div>
            </div>

            {track.source_url && (
                <a
                    className="now-playing-source"
                    href={track.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Open original source
                    <Icon
                        name="arrow-up-right"
                        size={16}
                    />
                </a>
            )}
        </aside>
    )
}