import { TrackThumbnail } from '../../components/TrackThumbnail'
import { TrackDetails } from './TrackDetails'

import {
    useEffect,
    useState,
} from 'react'

import {
    searchCatalog,
    type Track,
} from '../../lib/api'

type SearchStatus =
    | 'loading'
    | 'success'
    | 'empty'
    | 'error'

interface GlobalSearchResultsProps {
    query: string

    onPlay?: (
        track: Track,
        tracks: Track[]
    ) => void

    onAddToQueue?: (track: Track) => void

    onPlayNext?: (track: Track) => void
}

export function GlobalSearchResults({
    query,
    onPlay,
    onAddToQueue,
    onPlayNext,
}: GlobalSearchResultsProps) {

    const [status, setStatus] =
        useState<SearchStatus>('loading')

    const [tracks, setTracks] =
        useState<Track[]>([])

    const [error, setError] =
        useState('')

    const [selectedTrack, setSelectedTrack] =
        useState<Track | null>(null)

    useEffect(() => {

        const controller =
            new AbortController()

        let active = true

        setStatus('loading')
        setTracks([])
        setError('')
        setSelectedTrack(null)

        searchCatalog(
            query,
            controller.signal
        )
            .then(results => {

                if (!active) return

                setTracks(results)

                setStatus(
                    results.length > 0
                        ? 'success'
                        : 'empty'
                )
            })
            .catch(reason => {

                if (
                    !active ||
                    controller.signal.aborted
                ) {
                    return
                }

                setError(
                    reason instanceof Error
                        ? reason.message
                        : 'Search failed. Please try again.'
                )

                setStatus('error')
            })

        return () => {
            active = false
            controller.abort()
        }

    }, [query])

    return (
        <section
            aria-label="Global search results"
            style={{
                padding: '24px 12px',
            }}
        >

            {/* SEARCH HEADER */}

            <div style={{ marginBottom: 24 }}>

                <p
                    style={{
                        opacity: 0.7,
                        fontSize: 12,
                        letterSpacing: 1.5,
                        fontWeight: 700,
                    }}
                >
                    MUSIC SEARCH
                </p>

                <h1 style={{ margin: '10px 0' }}>
                    Results for &quot;{query}&quot;
                </h1>

                {status === 'success' && (
                    <p>{tracks.length} tracks</p>
                )}

            </div>

            {/* LOADING */}

            {status === 'loading' && (
                <p role="status">
                    Searching music...
                </p>
            )}

            {/* EMPTY */}

            {status === 'empty' && (
                <div role="status">

                    <h2>No tracks found</h2>

                    <p>
                        Try a song title or artist name.
                    </p>

                </div>
            )}

            {/* ERROR */}

            {status === 'error' && (
                <div role="alert">

                    <h2>Unable to search</h2>

                    <p>{error}</p>

                </div>
            )}

            {/* SEARCH RESULTS */}

            {status === 'success' && (
                <div
                    style={{
                        display: 'grid',
                        gap: 12,
                    }}
                >

                    {tracks.map(track => (
                        <article
                            key={
                                `${track.ref.provider}:${track.ref.track_id}`
                            }
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 16,
                                padding: 12,
                                border: '1px solid rgba(190, 165, 255, 0.22)',
                                borderRadius: 18,
                                background: 'rgba(255,255,255,0.035)',
                            }}
                        >

                            {/* THUMBNAIL */}

                            <TrackThumbnail
                                src={track.thumbnail_url}
                                trackId={track.ref.track_id}
                                provider={track.ref.provider}
                                size={64}
                                className="global-search-thumbnail"
                            />
                            {/* METADATA */}

                            <div
                                style={{
                                    minWidth: 0,
                                    flex: 1,
                                }}
                            >

                                <button
                                    type="button"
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

                                <p
                                    style={{
                                        margin: '5px 0',
                                        opacity: 0.75,
                                    }}
                                >
                                    {track.artists.join(', ')
                                        || 'Unknown artist'}
                                </p>

                                <small
                                    style={{
                                        opacity: 0.65,
                                    }}
                                >

                                    {track.ref.provider === 'youtube_music'
                                        ? 'YouTube Music'
                                        : track.ref.provider}

                                    {track.duration_seconds != null
                                        ? ` · ${Math.floor(
                                            track.duration_seconds / 60
                                        )}:${String(
                                            track.duration_seconds % 60
                                        ).padStart(2, '0')}`
                                        : ''}

                                </small>

                            </div>

                            {/* SOURCE */}

                            {track.source_url && (
                                <a
                                    href={track.source_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Open source
                                </a>
                            )}

                        </article>
                    ))}

                </div>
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

        </section>
    )
}