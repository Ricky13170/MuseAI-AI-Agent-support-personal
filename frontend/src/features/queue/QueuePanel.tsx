import {
    useEffect,
    useRef,
    useState,
} from 'react'

import { createPortal } from 'react-dom'
import { Icon } from '../../components/Icon'
import { TrackThumbnail } from '../../components/TrackThumbnail'
import type { AutoplayStatus } from '../../hooks/useAutoplay'
import type { Track } from '../../lib/api'
import type { PlayerState } from '../../types/player'

import './queue.css'


interface QueueProps {

    onClose: () => void

    state: PlayerState

    upcomingTracks: Track[]
    currentIndex: number

    onTogglePlayback: () => void

    onSelectTrack: (index: number) => void

    onRemoveTrack: (index: number) => void

    onMoveTrack: (
        fromIndex: number,
        toIndex: number
    ) => void

    onClearQueue: () => void


    /* US006 - AUTOPLAY */

    autoplayEnabled: boolean

    autoplayTracks: Track[]

    autoplayStatus: AutoplayStatus

    autoplayError: string | null

    onAutoplayChange: (enabled: boolean) => void

    onAutoplayRetry: () => void
    onPlayRelatedTrack: (track: Track) => void
}


function formatDuration(
    seconds: number | null
): string {
    if (seconds === null) return '—'

    return `${Math.floor(seconds / 60)}:${String(
        seconds % 60
    ).padStart(2, '0')}`
}

function Artwork({
    track,
}: {
    track: Track | null
}) {
    return (
        <span className="muse-queue-artwork">

            {track ? (
                <TrackThumbnail
                    src={track.thumbnail_url}
                    trackId={track.ref.track_id}
                    provider={track.ref.provider}
                    className="queue-track-thumbnail"
                    size="100%"
                    lazy={false}
                />
            ) : (
                <Icon
                    name="music"
                    size={23}
                />
            )}

        </span>
    )
}

export function Queue({
    onClose,
    state,
    upcomingTracks,
    currentIndex,
    onTogglePlayback,
    onSelectTrack,
    onRemoveTrack,
    onMoveTrack,
    onClearQueue,
    autoplayEnabled,
    autoplayTracks,
    autoplayStatus,
    autoplayError,
    onAutoplayChange,
    onAutoplayRetry,
    onPlayRelatedTrack,
}: QueueProps) {


    const [closing, setClosing] =
        useState(false)

    const timer =
        useRef<number | null>(null)

    const closingRef = useRef(false)

    const panelRef =
        useRef<HTMLElement>(null)

    const closeRef = useRef(onClose)

    useEffect(() => {
        closeRef.current = onClose
    }, [onClose])

    function closeQueue() {
        if (closingRef.current) return

        closingRef.current = true

        if (
            window.matchMedia(
                '(prefers-reduced-motion: reduce)'
            ).matches
        ) {
            closeRef.current()
            return
        }

        setClosing(true)

        timer.current = window.setTimeout(
            () => closeRef.current(),
            240
        )
    }

    useEffect(() => {
        const previousFocus =
            document.activeElement

        const previousOverflow =
            document.body.style.overflow

        document.body.style.overflow =
            'hidden'

        panelRef.current?.focus()

        function handleKey(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                event.preventDefault()
                closeQueue()
            }

            if (event.key !== 'Tab') return

            const items =
                panelRef.current?.querySelectorAll<HTMLElement>(
                    'button:not(:disabled), a[href], input:not(:disabled)'
                )

            if (!items?.length) return

            const first = items[0]
            const last = items[items.length - 1]

            if (
                event.shiftKey &&
                (
                    document.activeElement === first ||
                    document.activeElement === panelRef.current
                )
            ) {
                event.preventDefault()
                last.focus()

            } else if (
                !event.shiftKey &&
                document.activeElement === last
            ) {
                event.preventDefault()
                first.focus()
            }
        }

        document.addEventListener(
            'keydown',
            handleKey
        )

        return () => {
            document.removeEventListener(
                'keydown',
                handleKey
            )

            document.body.style.overflow =
                previousOverflow

            if (timer.current !== null) {
                window.clearTimeout(timer.current)
            }

            if (previousFocus instanceof HTMLElement) {
                previousFocus.focus()
            }
        }
    }, [])

    const isPlaying =
        state.status === 'playing' ||
        state.status === 'buffering'

    const canToggle = [
        'ready',
        'playing',
        'paused',
        'buffering',
        'ended',
        'autoplay_blocked',

    ].includes(state.status)

    return createPortal(
        <div
            className={
                `muse-queue-overlay ${closing ? 'is-closing' : ''}`
            }
        >

            {/* BACKDROP */}

            <button
                type="button"
                className="muse-queue-scrim"
                aria-label="Dismiss queue overlay"
                tabIndex={-1}
                onClick={closeQueue}
            />

            {/* DRAWER */}

            <aside
                ref={panelRef}
                tabIndex={-1}
                className="queue-drawer muse-queue-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Play queue"
            >

                {/* HEADER */}

                <header className="muse-queue-header">

                    <div>

                        <div className="eyebrow accent">
                            COMING UP
                        </div>

                        <h2>Play queue</h2>

                    </div>

                    <button
                        type="button"
                        className="icon-btn"
                        onClick={closeQueue}
                        aria-label="Close queue"
                    >
                        <Icon
                            name="x"
                            size={22}
                        />
                    </button>

                </header>

                {/* CURRENT TRACK */}

                <section className="muse-queue-current">

                    <div className="eyebrow">
                        CURRENT TRACK
                    </div>

                    <div className="muse-queue-current-row">

                        <Artwork track={state.track} />

                        <div className="muse-queue-track-info">

                            <strong>
                                {state.track?.title
                                    ?? 'Nothing playing'}
                            </strong>

                            <small>
                                {state.track
                                    ? state.track.artists.join(', ')
                                    || 'Unknown artist'
                                    : 'Select a track to begin'}
                            </small>

                            {state.track && (
                                <small
                                    className={
                                        `muse-queue-status ${state.status === 'autoplay_blocked'
                                            ? 'is-autoplay-blocked'
                                            : ''
                                        }`
                                    }
                                    role="status"
                                >
                                    {state.status === 'autoplay_blocked'
                                        ? 'Click play to continue'
                                        : state.status}
                                </small>
                            )}

                        </div>

                        {state.track && (
                            <button
                                type="button"
                                className="muse-queue-action"
                                onClick={onTogglePlayback}
                                disabled={!canToggle}
                                aria-label={
                                    isPlaying
                                        ? 'Pause'
                                        : 'Play'
                                }
                            >

                                {isPlaying ? (
                                    <svg
                                        width="19"
                                        height="19"
                                        viewBox="0 0 24 24"
                                        fill="currentColor"
                                        aria-hidden="true"
                                    >
                                        <rect
                                            x="6"
                                            y="4"
                                            width="4"
                                            height="16"
                                            rx="1"
                                        />

                                        <rect
                                            x="14"
                                            y="4"
                                            width="4"
                                            height="16"
                                            rx="1"
                                        />
                                    </svg>
                                ) : (
                                    <Icon
                                        name="play"
                                        size={19}
                                    />
                                )}

                            </button>
                        )}

                    </div>

                </section>

                {/* UP NEXT HEADER */}

                <div className="muse-queue-next-header">

                    <div
                        className="eyebrow"
                        aria-live="polite"
                    >
                        UP NEXT · {upcomingTracks.length} TRACKS
                    </div>

                    <button
                        type="button"
                        className="muse-queue-clear"
                        disabled={upcomingTracks.length === 0}
                        onClick={onClearQueue}
                    >
                        Clear all
                    </button>

                </div>

                {/* UPCOMING TRACKS */}

                <div className="muse-queue-list">

                    {upcomingTracks.length === 0 ? (

                        <div className="muse-queue-empty">

                            <span className="empty-icon">
                                <Icon
                                    name="list"
                                    size={37}
                                />
                            </span>

                            <h3>Your queue is empty</h3>

                            <p>
                                {autoplayEnabled && state.track
                                    ? 'Autoplay will keep your music going.'
                                    : 'Add more tracks to keep listening.'}
                            </p>

                        </div>

                    ) : (

                        upcomingTracks.map((track, i) => {

                            const index =
                                currentIndex + 1 + i

                            return (
                                <article
                                    className="muse-queue-row"
                                    key={
                                        `${track.ref.provider}:` +
                                        `${track.ref.track_id}:${index}`
                                    }
                                    style={{
                                        animationDelay:
                                            `${Math.min(i, 6) * 25}ms`,
                                    }}
                                >

                                    {/* TRACK INFORMATION */}

                                    <button
                                        type="button"
                                        className="muse-queue-select"
                                        onClick={() =>
                                            onSelectTrack(index)
                                        }
                                        aria-label={
                                            `Play ${track.title}`
                                        }
                                    >

                                        <Artwork track={track} />

                                        <div className="muse-queue-track-info">

                                            <strong>
                                                {track.title}
                                            </strong>

                                            <small>
                                                {track.artists.join(', ')
                                                    || 'Unknown artist'}
                                            </small>

                                            <small>
                                                {formatDuration(
                                                    track.duration_seconds
                                                )}
                                            </small>

                                        </div>

                                    </button>

                                    {/* QUEUE ACTIONS */}

                                    <div className="muse-queue-actions">

                                        {/* MOVE UP */}

                                        <button
                                            type="button"
                                            className="muse-queue-action"
                                            disabled={i === 0}
                                            title="Move up"
                                            aria-label={
                                                `Move ${track.title} up`
                                            }
                                            onClick={() =>
                                                onMoveTrack(
                                                    index,
                                                    index - 1
                                                )
                                            }
                                        >
                                            ↑
                                        </button>

                                        {/* MOVE DOWN */}

                                        <button
                                            type="button"
                                            className="muse-queue-action"
                                            disabled={
                                                i === upcomingTracks.length - 1
                                            }
                                            title="Move down"
                                            aria-label={
                                                `Move ${track.title} down`
                                            }
                                            onClick={() =>
                                                onMoveTrack(
                                                    index,
                                                    index + 1
                                                )
                                            }
                                        >
                                            ↓
                                        </button>

                                        {/* REMOVE TRACK */}

                                        <button
                                            type="button"
                                            className="muse-queue-action remove"
                                            title="Remove track"
                                            aria-label={
                                                `Remove ${track.title}`
                                            }
                                            onClick={() =>
                                                onRemoveTrack(index)
                                            }
                                        >
                                            <Icon
                                                name="x"
                                                size={15}
                                            />
                                        </button>

                                    </div>

                                </article>
                            )
                        })

                    )}

                    {/* US006 - AUTOPLAY */}
                    <section className="muse-autoplay-section" aria-label="Autoplay">
                        <div className="muse-autoplay-card">
                            <div className="muse-autoplay-icon" aria-hidden="true">∞</div>
                            <div className="muse-autoplay-info">
                                <strong>Autoplay</strong>
                                <small>Keep playing similar music</small>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-label="Autoplay"
                                aria-checked={autoplayEnabled}
                                className={`muse-autoplay-toggle ${autoplayEnabled ? 'is-enabled' : ''}`}
                                onClick={() => onAutoplayChange(!autoplayEnabled)}
                            >
                                <span className="muse-autoplay-thumb" />
                            </button>
                        </div>
                        {autoplayEnabled && (
                            <div className="muse-autoplay-content">
                                <div className="muse-autoplay-header">
                                    <span className="eyebrow">RELATED TRACKS</span>
                                    {autoplayStatus === 'ready' && upcomingTracks.length === 0 && (
                                        <span className="muse-autoplay-count">{autoplayTracks.length} tracks</span>
                                    )}
                                </div>
                                {!state.track ? (
                                    <div className="muse-autoplay-message">
                                        <Icon name="music" size={22} />
                                        <p>Play a track to discover related music.</p>
                                    </div>
                                ) : upcomingTracks.length > 0 ? (
                                    <div className="muse-autoplay-message">
                                        <Icon name="list" size={22} />
                                        <p>Related music will appear when your queue ends.</p>
                                    </div>
                                ) : autoplayStatus === 'loading' ? (
                                    <div className="muse-autoplay-loading" role="status">
                                        {[0, 1, 2].map(index => (
                                            <div key={index} className="muse-autoplay-skeleton" style={{ animationDelay: `${index * 100}ms` }} aria-hidden="true">
                                                <span className="skeleton-artwork" />
                                                <div className="skeleton-info">
                                                    <span className="skeleton-title" />
                                                    <span className="skeleton-artist" />
                                                </div>
                                            </div>
                                        ))}
                                        <small>Finding related music...</small>
                                    </div>
                                ) : autoplayStatus === 'error' || autoplayStatus === 'empty' ? (
                                    <div className={`muse-autoplay-message ${autoplayStatus === 'error' ? 'is-error' : ''}`} role="status">
                                        <strong>{autoplayStatus === 'error' ? 'Unable to load related tracks' : 'No related tracks found'}</strong>
                                        <p>{autoplayStatus === 'error' ? (autoplayError || 'Please try again.') : 'Try playing another song.'}</p>
                                        <button type="button" className="muse-autoplay-retry" onClick={onAutoplayRetry}>Try again</button>
                                    </div>
                                ) : autoplayStatus === 'ready' ? (
                                    <div className="muse-autoplay-tracks">
                                        {autoplayTracks.map((track, index) => (
                                            <button
                                                type="button"
                                                className="muse-queue-row muse-autoplay-row"
                                                key={
                                                    `${track.ref.provider}:` +
                                                    `${track.ref.track_id}`
                                                }
                                                onClick={() =>
                                                    onPlayRelatedTrack(track)
                                                }
                                                aria-label={`Play ${track.title}`}
                                                title={`Play ${track.title}`}
                                                style={{
                                                    animationDelay:
                                                        `${Math.min(index, 6) * 35}ms`,
                                                }}
                                            >
                                                <Artwork track={track} />
                                                <div className="muse-queue-track-info">
                                                    <strong>{track.title}</strong>
                                                    <small>{track.artists.join(', ') || 'Unknown artist'}</small>
                                                    <small>{formatDuration(track.duration_seconds)}</small>
                                                </div>
                                                <span className="muse-autoplay-track-label">{index === 0 ? 'Suggested next' : 'Related'}</span>
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="muse-autoplay-message">
                                        <Icon name="music" size={22} />
                                        <p>Related tracks will be prepared near the end of this song.</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </section>

                </div>

            </aside>

        </div>,
        document.body
    )
}