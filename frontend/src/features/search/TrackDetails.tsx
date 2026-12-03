import { TrackThumbnail } from '../../components/TrackThumbnail'
import { useState } from 'react'

import { Modal } from '../../components/Modal'

import type { Track } from '../../lib/api'

import { checkPlayback } from '../../lib/playback'

import './track-details.css'

interface TrackDetailsProps {
    track: Track

    onClose: () => void

    onPlay?: (track: Track) => void

    onAddToQueue?: (track: Track) => void

    onPlayNext?: (track: Track) => void
}

export function TrackDetails({
    track,
    onClose,
    onPlay,
    onAddToQueue,
    onPlayNext,
}: TrackDetailsProps) {

    const [playbackMessage, setPlaybackMessage] =
        useState('')

    const playback = checkPlayback(track)

    const providerName =
        track.ref.provider === 'youtube_music'
            ? 'YouTube Music'
            : track.ref.provider === 'youtube'
                ? 'YouTube'
                : track.ref.provider

    function handlePlay() {
        if (onPlay) {
            onPlay(track)
            onClose()
            return
        }

        const result = checkPlayback(track)

        if (!result.available) {
            setPlaybackMessage(result.message)
            return
        }

        setPlaybackMessage(
            'In-app player is not implemented yet.'
        )
    }

    function handleAddToQueue() {
        if (!onAddToQueue) return

        onAddToQueue(track)

        setPlaybackMessage(
            'Added to your play queue.'
        )
    }

    function handlePlayNext() {
        if (!onPlayNext) return

        onPlayNext(track)

        setPlaybackMessage(
            'Added as the next track.'
        )
    }

    return (
        <Modal
            title="Track Details"
            onClose={onClose}
        >
            <div className="track-details">

                {/* TRACK IDENTITY */}

                <div className="track-details-hero">

                    <TrackThumbnail
                        src={track.thumbnail_url}
                        trackId={track.ref.track_id}
                        provider={track.ref.provider}
                        alt={track.title}
                        className="track-details-cover"
                        lazy={false}
                    />

                    <div className="track-details-heading">

                        <span className="track-details-eyebrow">
                            SONG
                        </span>

                        <h2>{track.title}</h2>

                        <p>
                            {track.artists.join(', ')
                                || 'Unknown artist'}
                        </p>

                        <span className="track-provider-pill">
                            {providerName}
                        </span>

                    </div>

                </div>

                {/* METADATA */}

                <div className="track-metadata-grid">

                    <div className="track-metadata-card">
                        <span>Provider</span>

                        <strong>
                            {providerName}
                        </strong>
                    </div>

                    <div className="track-metadata-card">
                        <span>Source ID</span>

                        <strong>
                            {track.ref.track_id}
                        </strong>
                    </div>

                </div>

                {/* PLAYBACK AVAILABILITY */}

                <div className="track-availability">

                    <span
                        className={
                            `track-status-dot ${playback.available
                                ? 'available'
                                : onPlay
                                    ? ''
                                    : 'unavailable'
                            }`
                        }
                    />

                    {playback.available
                        ? 'Playback reference available'
                        : onPlay
                            ? 'Playback availability will be checked'
                            : 'In-app playback unavailable'}

                </div>

                {/* PLAY TRACK */}

                <div className="track-details-actions">

                    <button
                        type="button"
                        className="track-play-button"
                        onClick={handlePlay}
                    >
                        <span aria-hidden="true">▶</span>

                        Play track
                    </button>

                    {track.source_url ? (
                        <a
                            className="track-source-button"
                            href={track.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open source"
                        >
                            Open in {providerName}

                            <span aria-hidden="true">↗</span>
                        </a>
                    ) : (
                        <span className="track-availability">
                            Original source unavailable
                        </span>
                    )}

                </div>

                {/* QUEUE ACTIONS */}

                {(onAddToQueue || onPlayNext) && (
                    <div className="track-details-actions">

                        {onAddToQueue && (
                            <button
                                type="button"
                                className="track-source-button"
                                onClick={handleAddToQueue}
                            >
                                <span aria-hidden="true">
                                    +
                                </span>

                                Add to Queue
                            </button>
                        )}

                        {onPlayNext && (
                            <button
                                type="button"
                                className="track-source-button"
                                onClick={handlePlayNext}
                            >
                                <span aria-hidden="true">
                                    ↠
                                </span>

                                Play Next
                            </button>
                        )}

                    </div>
                )}

                {/* PLAYBACK NOTIFICATION */}

                {playbackMessage && (
                    <div
                        className="track-playback-notice"
                        role="status"
                        aria-live="polite"
                    >
                        <span aria-hidden="true">ⓘ</span>

                        <p>{playbackMessage}</p>
                    </div>
                )}

                <div className="track-details-footer">
                    MUSE · YOUR AI MUSIC SPACE
                </div>

            </div>
        </Modal>
    )
}