import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { TrackThumbnail } from '../../components/TrackThumbnail'
import { VolumeControl } from './VolumeControl'

import type {
    PlayerState,
    PlayerStatus,
} from '../../types/player'

import './player-bar.css'

interface PlayerProps {
    onQueue: () => void
    state: PlayerState

    onTogglePlayback: () => void
    onPrevious: () => void
    onNext: () => void
    onSeek: (seconds: number) => void

    canPrevious: boolean
    canNext: boolean

    volume: number
    onVolumeChange: (volume: number) => void
    lyricsOpen: boolean
    onToggleLyrics: () => void
}

const statusLabels: Record<PlayerStatus, string> = {
    idle: 'Nothing playing',
    resolving: 'Checking playback...',
    loading: 'Loading player...',
    ready: 'Ready to play',
    playing: 'Now Playing',
    paused: 'Paused',
    buffering: 'Buffering...',
    ended: 'Playback ended',
    error: 'Playback failed',
    autoplay_blocked: 'Click play to continue',
}

function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds)) return '0:00'

    const safe = Math.max(0, Math.floor(seconds))

    const minutes = Math.floor(safe / 60)

    const remainder = String(
        safe % 60
    ).padStart(2, '0')

    return `${minutes}:${remainder}`
}

export function Player(props: PlayerProps) {
    return (
        <MiniPlayer
            key={props.state.requestId}
            {...props}
        />
    )
}

function MiniPlayer({
    onQueue,
    state,
    onTogglePlayback,
    onPrevious,
    onNext,
    onSeek,
    canPrevious,
    canNext,
    volume,
    onVolumeChange,
    lyricsOpen,
    onToggleLyrics,
}: PlayerProps) {

    const {
        track,
        status,
        error,
        currentTime,
        duration,
    } = state

    const [dragValue, setDragValue] =
        useState<number | null>(null)

    const [dragging, setDragging] =
        useState(false)

    const isPlaying =
        status === 'playing' ||
        status === 'buffering'

    const canToggle = [
        'ready',
        'playing',
        'paused',
        'buffering',
        'ended',
        'autoplay_blocked',

    ].includes(status)

    const totalDuration =
        duration > 0
            ? duration
            : track?.duration_seconds ?? 0

    const canSeek =
        canToggle &&
        totalDuration > 0

    const progressValue = Math.max(
        0,
        Math.min(
            dragValue ?? currentTime,
            totalDuration
        )
    )

    const progressPercent =
        totalDuration > 0
            ? progressValue / totalDuration * 100
            : 0

    function commitSeek(seconds: number) {
        setDragging(false)
        setDragValue(null)

        if (canSeek) {
            onSeek(seconds)
        }
    }

    return (
        <footer
            className="player-bar muse-mini-player"
            aria-label="Music player"
        >

            {/* MAIN CONTROL ROW */}

            <div className="mini-player-main">

                {/* CURRENT TRACK */}

                <div className="mini-track">

                    <div className="mini-artwork">

                        {track ? (
                            <TrackThumbnail
                                src={track.thumbnail_url}
                                trackId={track.ref.track_id}
                                provider={track.ref.provider}
                                className="mini-track-thumbnail"
                                size="100%"
                                lazy={false}
                            />
                        ) : (
                            <Icon
                                name="music"
                                size={23}
                            />
                        )}

                    </div>

                    <div className="mini-track-info">

                        <strong title={track?.title}>
                            {track?.title
                                ?? 'Nothing playing'}
                        </strong>

                        <small>
                            {track
                                ? track.artists.join(', ')
                                || 'Unknown artist'
                                : 'Discover your music'}
                        </small>

                    </div>

                </div>

                {/* PLAYBACK CONTROLS */}

                <div className="mini-controls">

                    <button
                        type="button"
                        className="mini-control"
                        disabled={!canPrevious}
                        onClick={onPrevious}
                        aria-label="Previous track"
                        title="Previous track"
                    >
                        <Icon
                            name="skip-back"
                            size={21}
                        />
                    </button>

                    <button
                        type="button"
                        className="mini-play-button"
                        disabled={!canToggle}
                        onClick={onTogglePlayback}
                        aria-label={
                            isPlaying ? 'Pause' : 'Play'
                        }
                        title={
                            isPlaying ? 'Pause' : 'Play'
                        }
                    >

                        {isPlaying ? (
                            <svg
                                width="22"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                aria-hidden="true"
                            >
                                <rect
                                    x="6"
                                    y="4"
                                    width="4"
                                    height="16"
                                    rx="1.5"
                                />

                                <rect
                                    x="14"
                                    y="4"
                                    width="4"
                                    height="16"
                                    rx="1.5"
                                />
                            </svg>
                        ) : (
                            <Icon
                                name="play"
                                size={22}
                            />
                        )}

                    </button>

                    <button
                        type="button"
                        className="mini-control"
                        disabled={!canNext}
                        onClick={onNext}
                        aria-label="Next track"
                        title="Next track"
                    >
                        <Icon
                            name="skip-forward"
                            size={21}
                        />
                    </button>

                </div>

                {/* PLAYER TOOLS */}

                <div className="mini-tools">

                    <span
                        className={`mini-status-dot ${status}`}
                        role="status"
                        aria-label={statusLabels[status]}
                        title={statusLabels[status]}
                    />
                    {status === 'autoplay_blocked' && (
                        <span
                            className="mini-autoplay-hint"
                            role="status"
                        >
                            Click play to continue
                        </span>
                    )}

                    {/* LYRICS CONTROL */}

                    <button
                        type="button"
                        className={`mini-lyrics-button ${lyricsOpen ? 'is-active' : ''
                            }`}

                        onClick={onToggleLyrics}

                        aria-label={
                            lyricsOpen
                                ? 'Close lyrics'
                                : 'Open lyrics'
                        }

                        aria-pressed={lyricsOpen}

                        aria-haspopup="dialog"

                        title="Lyrics"
                    >

                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >

                            <circle
                                cx="16"
                                cy="8"
                                r="5"
                            />

                            <path d="M12.5 11.5L3.5 20Q2.5 21 3.5 22Q4.5 23 5.5 22L14.5 13" />

                        </svg>

                    </button>

                    {/* VOLUME CONTROL */}

                    <VolumeControl
                        volume={volume}
                        onVolumeChange={onVolumeChange}
                    />

                    {/* QUEUE BUTTON */}

                    <button
                        type="button"
                        className="mini-control mini-queue-button"
                        onClick={onQueue}
                        aria-label="Open play queue"
                        title="Play queue"
                    >
                        <Icon
                            name="list"
                            size={22}
                        />
                    </button>

                </div>

            </div>

            {/* PROGRESS BAR */}

            <div className="mini-progress">

                <span className="mini-time">
                    {formatTime(progressValue)}
                </span>

                <div className="mini-progress-container">

                    <div
                        className="mini-progress-track"
                        aria-hidden="true"
                    />

                    <div
                        className="mini-progress-fill"
                        aria-hidden="true"
                        style={{
                            width: `${progressPercent}%`,
                        }}
                    />

                    <input
                        className="mini-progress-input"
                        type="range"
                        min={0}
                        max={totalDuration || 1}
                        step={1}
                        value={progressValue}
                        disabled={!canSeek}

                        onPointerDown={() => {
                            setDragging(true)
                            setDragValue(currentTime)
                        }}

                        onChange={event => {
                            const value = Number(
                                event.currentTarget.value
                            )

                            if (dragging) {
                                setDragValue(value)
                            } else {
                                onSeek(value)
                            }
                        }}

                        onPointerUp={event => {
                            commitSeek(
                                Number(
                                    event.currentTarget.value
                                )
                            )
                        }}

                        onPointerCancel={() => {
                            setDragging(false)
                            setDragValue(null)
                        }}

                        onBlur={() => {
                            if (dragging) {
                                commitSeek(progressValue)
                            }
                        }}

                        aria-label="Seek playback position"

                        aria-valuetext={
                            `${formatTime(progressValue)} of ` +
                            formatTime(totalDuration)
                        }
                    />

                </div>

                <span className="mini-time">
                    {formatTime(totalDuration)}
                </span>

            </div>

            {/* PLAYBACK ERROR */}

            {error && (
                <div
                    className="mini-player-error"
                    role="alert"
                >
                    {error}
                </div>
            )}

        </footer>
    )
}