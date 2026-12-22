import { useLyricsSync } from '../../hooks/useLyricsSync'
import type { LyricsLine } from '../../types/lyrics'
import { useLyrics } from '../../hooks/useLyrics'
import {
    useEffect,
    useRef,
} from 'react'

import { createPortal } from 'react-dom'

import type { Track } from '../../lib/api'

import './lyrics.css'

const EMPTY_LINES: LyricsLine[] = []
interface LyricsPopupProps {
    open: boolean
    track: Track | null
    currentTime: number
    onClose: () => void
    onSeek: (seconds: number) => void
    canSeek: boolean
}


export function LyricsPopup({
    open,
    track,
    currentTime,
    onClose,
    onSeek,
    canSeek,
}: LyricsPopupProps) {

    const closeRef = useRef<HTMLButtonElement>(null)
    const lyrics = useLyrics(track, open)
    const isSynced =
        lyrics.data?.status === 'synced'

    const trackKey = track
        ? `${track.ref.provider}:${track.ref.track_id}`
        : null

    const sync = useLyricsSync(

        isSynced
            ? lyrics.data?.lines ?? EMPTY_LINES
            : EMPTY_LINES,

        currentTime,

        open && isSynced,

        trackKey
    )

    /* KEYBOARD CONTROL */

    useEffect(() => {

        if (!open) return

        const previousFocus =
            document.activeElement as HTMLElement | null

        closeRef.current?.focus()

        function handleKey(event: KeyboardEvent) {

            if (event.key === 'Escape') {
                event.preventDefault()
                onClose()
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

            previousFocus?.focus()
        }

    }, [open, onClose])

    /* =========================================
       CLICK TO SEEK
    ========================================= */

    function handleLyricSeek(seconds: number) {

        if (
            !canSeek ||
            !isSynced ||
            !Number.isFinite(seconds) ||
            seconds < 0
        ) {
            return
        }

        sync.resumeAutoScroll()

        onSeek(seconds)
    }
    if (!open) return null


    return createPortal(

        <div className="muse-lyrics-overlay">

            {/* BACKDROP */}

            <div
                className="muse-lyrics-scrim"
                onClick={onClose}
                aria-hidden="true"
            />


            {/* LYRICS PANEL */}

            <section
                className="muse-lyrics-panel"
                role="dialog"
                aria-labelledby="muse-lyrics-title"
            >

                {/* HEADER */}

                <header className="muse-lyrics-header">

                    <div className="muse-lyrics-track">

                        <div className="muse-lyrics-artwork">

                            {track?.thumbnail_url && (

                                <img
                                    src={track.thumbnail_url}
                                    alt=""
                                />

                            )}

                        </div>

                        <div className="muse-lyrics-track-info">

                            <span className="muse-lyrics-kicker">
                                LYRICS
                            </span>

                            <h2 id="muse-lyrics-title">

                                {track?.title ??
                                    'Nothing playing'}

                            </h2>

                            <p>

                                {track?.artists.join(', ') ??
                                    'Select a song to view lyrics'}

                            </p>

                        </div>

                    </div>


                    <button
                        ref={closeRef}
                        type="button"
                        className="muse-lyrics-close"
                        onClick={onClose}
                        aria-label="Close lyrics"
                        title="Close lyrics"
                    >

                        <svg
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                        >
                            <path d="M6 6L18 18" />
                            <path d="M18 6L6 18" />
                        </svg>

                    </button>

                </header>


                {/* LYRICS BODY */}


                {/* LYRICS BODY */}

                <div
                    ref={sync.containerRef}

                    className={`muse-lyrics-body ${isSynced ? 'is-synced' : ''
                        }`}

                    onWheel={
                        isSynced
                            ? sync.pauseAutoScroll
                            : undefined
                    }

                    onTouchMove={
                        isSynced
                            ? sync.pauseAutoScroll
                            : undefined
                    }

                    tabIndex={0}

                    onKeyDown={event => {

                        if (
                            isSynced &&
                            [
                                'ArrowUp',
                                'ArrowDown',
                                'PageUp',
                                'PageDown',
                                'Home',
                                'End',
                            ].includes(event.key)
                        ) {
                            sync.pauseAutoScroll()
                        }
                    }}
                >

                    {/* NOTHING PLAYING */}

                    {!track && (

                        <div className="muse-lyrics-empty">

                            <h3>Nothing playing</h3>

                            <p>
                                Play a song to start your
                                lyrics experience.
                            </p>

                        </div>
                    )}


                    {/* LOADING */}

                    {track && lyrics.status === 'loading' && (

                        <div
                            className="muse-lyrics-loading"
                            role="status"
                            aria-label="Loading lyrics"
                        >

                            {[92, 72, 85, 64, 78, 52].map(
                                (width, index) => (

                                    <div
                                        className="muse-lyrics-skeleton"
                                        key={index}
                                        style={{
                                            width: `${width}%`,
                                        }}
                                    />

                                )
                            )}

                        </div>
                    )}


                    {/* PROVIDER ERROR */}

                    {track && lyrics.status === 'error' && (

                        <div className="muse-lyrics-empty">

                            <h3>Unable to load lyrics</h3>

                            <p>{lyrics.error}</p>

                            <button
                                type="button"
                                className="muse-lyrics-retry"
                                onClick={lyrics.retry}
                            >
                                Try again
                            </button>

                        </div>
                    )}

                    {/* SYNCED LYRICS */}

                    {track &&
                        lyrics.status === 'success' &&
                        lyrics.data?.status === 'synced' && (

                            <div className="muse-lyrics-content muse-lyrics-synced">

                                {lyrics.data.lines.map((line, index) => (

                                    <button
                                        type="button"
                                        key={`${trackKey}:${line.start_seconds}:${index}`}

                                        ref={element => {
                                            sync.registerLine(index, element)
                                        }}

                                        disabled={!canSeek}

                                        onClick={() =>
                                            handleLyricSeek(line.start_seconds)
                                        }

                                        className={`
                        muse-lyrics-readable-line
                        muse-lyrics-sync-line
                        muse-lyrics-seek-line
                        ${index === sync.activeIndex ? 'is-active' : ''}
                        ${sync.activeIndex >= 0 &&
                                                index < sync.activeIndex
                                                ? 'is-past'
                                                : ''}
                    `}

                                        aria-current={
                                            index === sync.activeIndex
                                                ? 'true'
                                                : undefined
                                        }

                                        title={canSeek ? 'Click to seek' : undefined}
                                    >
                                        {line.text || '\u00a0'}
                                    </button>
                                ))}

                            </div>
                        )}
                    {/* PLAIN LYRICS */}

                    {track &&
                        lyrics.status === 'success' &&
                        lyrics.data?.status === 'plain' && (

                            <div className="muse-lyrics-content">

                                {lyrics.data.plain_lyrics
                                    ?.split(/\r?\n/)
                                    .map((line, index) => (

                                        <p
                                            key={index}
                                            className="muse-lyrics-readable-line"
                                        >
                                            {line || '\u00a0'}
                                        </p>

                                    ))}

                            </div>
                        )}


                    {/* UNAVAILABLE */}

                    {track &&
                        lyrics.status === 'success' &&
                        lyrics.data?.status === 'unavailable' && (

                            <div className="muse-lyrics-empty">

                                <h3>Lyrics unavailable</h3>

                                <p>
                                    We couldn't find lyrics
                                    for this track.
                                </p>

                                <button
                                    type="button"
                                    className="muse-lyrics-retry"
                                    onClick={lyrics.retry}
                                >
                                    Try again
                                </button>

                            </div>
                        )}


                    {/* INSTRUMENTAL */}

                    {track &&
                        lyrics.status === 'success' &&
                        lyrics.data?.status === 'instrumental' && (

                            <div className="muse-lyrics-empty">

                                <h3>Instrumental track</h3>

                                <p>
                                    Enjoy the music.
                                </p>

                            </div>
                        )}

                </div>



                {/* FOOTER */}

                <footer className="muse-lyrics-footer">
                    {isSynced && sync.manualScroll && (

                        <button
                            type="button"
                            className="muse-lyrics-resume"
                            onClick={sync.resumeAutoScroll}
                        >

                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M12 5v14" />
                                <path d="m6 13 6 6 6-6" />
                            </svg>

                            Resume sync

                        </button>
                    )}
                    <span>muse.</span>

                    <span>
                        {lyrics.data?.source === 'youtube_music'
                            ? 'YouTube Music'
                            : lyrics.data?.source === 'lrclib'
                                ? 'LRCLIB'
                                : 'Your lyrics experience'}

                        {lyrics.data?.status === 'synced'
                            ? ' · Synced lyrics'
                            : lyrics.data?.status === 'plain'
                                ? ' · Plain lyrics'
                                : ''}
                    </span>

                </footer>

            </section>

        </div>,

        document.body
    )
}
