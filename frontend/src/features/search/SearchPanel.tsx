import { TrackDetails } from './TrackDetails'
import { TrackThumbnail } from '../../components/TrackThumbnail'
import {
    useEffect,
    useRef,
    useState,
} from 'react'

import { Icon } from '../../components/Icon'

import {
    searchCatalog,
    type Track,
} from '../../lib/api'

type SearchStatus =
    | 'idle'
    | 'loading'
    | 'success'
    | 'empty'
    | 'error'

interface DiscoverProps {
    query: string

    onPlay?: (
        track: Track,
        tracks: Track[]
    ) => void

    onAddToQueue?: (track: Track) => void

    onPlayNext?: (track: Track) => void
}

function formatDuration(
    seconds: number | null
): string {

    if (seconds === null) return '—'

    const minutes = Math.floor(seconds / 60)

    const remainder = String(
        seconds % 60
    ).padStart(2, '0')

    return `${minutes}:${remainder}`
}

export function Discover({
    query,
    onPlay,
    onAddToQueue,
    onPlayNext,
}: DiscoverProps) {

    const [value, setValue] = useState(query)

    const [searched, setSearched] =
        useState('')

    const [tracks, setTracks] =
        useState<Track[]>([])

    const [status, setStatus] =
        useState<SearchStatus>('idle')

    const [error, setError] = useState('')

    const request =
        useRef<AbortController | null>(null)

    const [selectedTrack, setSelectedTrack] =
        useState<Track | null>(null)

    useEffect(() => {
        return () => request.current?.abort()
    }, [])

    function edit(text: string) {
        setSelectedTrack(null)

        request.current?.abort()

        setValue(text)
        setTracks([])
        setError('')
        setStatus('idle')
    }

    async function search(input: string) {

        setSelectedTrack(null)

        const term = input.trim()

        request.current?.abort()

        if (!term) {
            setTracks([])
            setSearched('')

            setError(
                'Please enter a song, artist, or keyword.'
            )

            setStatus('error')
            return
        }

        const controller =
            new AbortController()

        request.current = controller

        setValue(term)
        setSearched(term)
        setTracks([])
        setError('')
        setStatus('loading')

        try {
            const results = await searchCatalog(
                term,
                controller.signal
            )

            if (controller.signal.aborted) return

            setTracks(results)

            setStatus(
                results.length > 0
                    ? 'success'
                    : 'empty'
            )

        } catch (cause) {
            if (controller.signal.aborted) return

            setError(
                cause instanceof Error
                    ? cause.message
                    : 'Music provider unavailable.'
            )

            setStatus('error')

        } finally {
            if (request.current === controller) {
                request.current = null
            }
        }
    }

    return (
        <div className="discover">

            {/* PAGE HEADING */}

            <div className="page-head">

                <div className="eyebrow accent">
                    YOUR NEXT DISCOVERY
                </div>

                <h1>
                    Find your <span>next favorite.</span>
                </h1>

                <p>
                    Search by song, artist, or keyword.
                </p>

            </div>

            {/* SEARCH FORM */}

            <form
                className="discover-form"
                onSubmit={event => {
                    event.preventDefault()
                    void search(value)
                }}
            >

                <Icon name="search" size={24} />

                <input
                    autoFocus
                    aria-label="Search tracks and artists"
                    placeholder="What do you want to listen to?"
                    value={value}
                    onChange={event =>
                        edit(event.target.value)
                    }
                />

                <button
                    className="btn primary"
                    type="submit"
                    disabled={status === 'loading'}
                >
                    {status === 'loading'
                        ? 'Searching...'
                        : 'Search'}

                    <Icon
                        name="arrow-right"
                        size={16}
                    />
                </button>

            </form>

            {/* ERROR STATE */}

            {status === 'error' && (
                <div
                    className="notice"
                    role="alert"
                >

                    <Icon
                        name="info"
                        size={20}
                    />

                    <div>
                        <strong>Unable to search</strong>
                        <p>{error}</p>
                    </div>

                    <button
                        className="icon-btn"
                        aria-label="Dismiss error"
                        onClick={() => {
                            setError('')
                            setStatus('idle')
                        }}
                    >
                        <Icon
                            name="x"
                            size={16}
                        />
                    </button>

                </div>
            )}

            {/* LOADING STATE */}

            {status === 'loading' && (
                <div
                    className="discover-empty"
                    role="status"
                    aria-live="polite"
                >

                    <Icon
                        name="disc"
                        size={42}
                    />

                    <h3>Searching music...</h3>

                    <p>
                        Looking for real tracks from YouTube.
                    </p>

                </div>
            )}

            {/* EMPTY STATE */}

            {status === 'empty' && (
                <div
                    className="discover-empty"
                    role="status"
                >

                    <Icon
                        name="search"
                        size={40}
                    />

                    <h3>No tracks found</h3>

                    <p>
                        No matching tracks for "{searched}".
                        Try another keyword.
                    </p>

                </div>
            )}

            {/* SEARCH RESULTS */}

            {status === 'success' && (
                <section
                    className="discover-results"
                    aria-label="Search results"
                >

                    <div className="section-heading">

                        <div>

                            <div className="eyebrow">
                                SEARCH RESULTS
                            </div>

                            <h2>
                                Results for "{searched}"
                            </h2>

                        </div>

                        <span className="search-count">
                            {tracks.length} tracks
                        </span>

                    </div>

                    <div className="search-result-list">

                        {tracks.map(track => (
                            <div
                                className="search-result"
                                key={
                                    `${track.ref.provider}:${track.ref.track_id}`
                                }
                            >

                                <TrackThumbnail
                                    src={track.thumbnail_url}
                                    trackId={track.ref.track_id}
                                    provider={track.ref.provider}
                                    className="search-result-thumbnail"
                                    size={64}
                                />

                                <div className="search-result-info">

                                    <button
                                        type="button"
                                        title={track.title}
                                        onClick={() =>
                                            setSelectedTrack(track)
                                        }
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            padding: 0,
                                            color: 'inherit',
                                            font: 'inherit',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                        }}
                                    >
                                        {track.title}
                                    </button>

                                    <small>

                                        {track.artists.join(', ')
                                            || 'Unknown channel'}

                                        {' · '}

                                        {track.ref.provider}

                                    </small>

                                </div>

                                <span className="search-result-duration">
                                    {formatDuration(
                                        track.duration_seconds
                                    )}
                                </span>

                                {track.source_url && (
                                    <a
                                        className="search-result-source"
                                        href={track.source_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Open source

                                        <Icon
                                            name="arrow-up-right"
                                            size={16}
                                        />
                                    </a>
                                )}

                            </div>
                        ))}

                    </div>

                </section>
            )}

            {/* INITIAL STATE */}

            {status === 'idle' && (
                <>
                    <div className="content-section">

                        <div className="section-heading">

                            <div>

                                <div className="eyebrow">
                                    NOT SURE WHERE TO START?
                                </div>

                                <h2>
                                    Start with an idea
                                </h2>

                            </div>

                        </div>

                        <div className="search-chips">

                            {[
                                'Lo-fi beats',
                                'Vietnamese indie',
                                'Jazz for work',
                                'Acoustic evenings',
                            ].map(chip => (
                                <button
                                    key={chip}
                                    onClick={() =>
                                        void search(chip)
                                    }
                                >

                                    <Icon
                                        name="search"
                                        size={16}
                                    />

                                    {chip}

                                    <Icon
                                        name="arrow-up-right"
                                        size={16}
                                    />

                                </button>
                            ))}

                        </div>

                    </div>

                    <div className="discover-empty">

                        <span className="disc-art">

                            <Icon
                                name="disc"
                                size={68}
                            />

                            <i>♪</i>

                        </span>

                        <h3>
                            A whole world of music awaits.
                        </h3>

                        <p>
                            Type a song, artist, or keyword
                            and press Search.
                        </p>

                    </div>
                </>
            )}

            {/* TRACK DETAILS */}

            {selectedTrack && (
                <TrackDetails
                    track={selectedTrack}
                    onClose={() =>
                        setSelectedTrack(null)
                    }
                    onPlay={
                        onPlay
                            ? track =>
                                onPlay(track, tracks)
                            : undefined
                    }
                    onAddToQueue={onAddToQueue}
                    onPlayNext={onPlayNext}
                />
            )}

        </div>
    )
}