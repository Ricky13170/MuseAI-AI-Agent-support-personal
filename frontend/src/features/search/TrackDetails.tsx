import { useState } from 'react'
import { Modal } from '../../components/Modal'
import type { Track } from '../../lib/api'
import { checkPlayback } from '../../lib/playback'
import './track-details.css'

interface TrackDetailsProps {
    track: Track
    onClose: () => void
}

export function TrackDetails({
    track,
    onClose,
}: TrackDetailsProps) {
    const [playbackMessage, setPlaybackMessage] = useState('')

    const playback = checkPlayback(track)

    const providerName =
        track.ref.provider === 'youtube_music'
            ? 'YouTube Music'
            : track.ref.provider === 'youtube'
                ? 'YouTube'
                : track.ref.provider

    function handlePlay() {
        const result = checkPlayback(track)

        if (!result.available) {
            setPlaybackMessage(result.message)
            return
        }

        setPlaybackMessage(
            'In-app player is not implemented yet.'
        )
    }

    return (
        <Modal title="Track Details" onClose={onClose}>
            <div className="track-details">

                {/* Track identity */}
                <div className="track-details-hero">
                    {track.thumbnail_url ? (
                        <img
                            className="track-details-cover"
                            src={track.thumbnail_url}
                            alt={track.title}
                        />
                    ) : (
                        <div className="track-details-cover track-cover-placeholder">
                            ♪
                        </div>
                    )}

                    <div className="track-details-heading">
                        <span className="track-details-eyebrow">
                            SONG
                        </span>

                        <h2>{track.title}</h2>

                        <p>
                            {track.artists.join(', ') || 'Unknown artist'}
                        </p>

                        <span className="track-provider-pill">
                            {providerName}
                        </span>
                    </div>
                </div>

                {/* Metadata */}
                <div className="track-metadata-grid">
                    <div className="track-metadata-card">
                        <span>Provider</span>
                        <strong>{providerName}</strong>
                    </div>

                    <div className="track-metadata-card">
                        <span>Source ID</span>
                        <strong>{track.ref.track_id}</strong>
                    </div>
                </div>

                {/* Playback availability */}
                <div className="track-availability">
                    <span
                        className={`track-status-dot ${playback.available
                                ? 'available'
                                : 'unavailable'
                            }`}
                    />

                    {playback.available
                        ? 'Playback reference available'
                        : 'In-app playback unavailable'}
                </div>

                {/* Actions */}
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

                {/* Playback notification */}
                {playbackMessage && (
                    <div
                        className="track-playback-notice"
                        role="status"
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