import { useEffect, useRef, useState } from 'react'
import { TrackDetails } from './TrackDetails'
import { TrackThumbnail } from '../../components/TrackThumbnail'
import { Icon } from '../../components/Icon'
import { searchCatalog, searchCatalogFiltered, type Track } from '../../lib/api'
import { SearchFilters } from './SearchFilters'
import {
    EMPTY_SEARCH_FILTERS,
    type SearchFilters as SearchFiltersType,
    type FilteredSearchResult,
} from '../../types/search'

type SearchStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error'

interface DiscoverProps {
    query: string
    onPlay?: (track: Track, tracks: Track[]) => void
    onAddToQueue?: (track: Track) => void
    onPlayNext?: (track: Track) => void
}

function formatDuration(seconds: number | null): string {
    if (seconds === null) return '—'
    const minutes = Math.floor(seconds / 60)
    const remainder = String(seconds % 60).padStart(2, '0')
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

    // US-003: draft selections and successfully applied filters are separate.
    const [draftFilters, setDraftFilters] = useState<SearchFiltersType>({ ...EMPTY_SEARCH_FILTERS })
    const [appliedFilters, setAppliedFilters] = useState<SearchFiltersType>({ ...EMPTY_SEARCH_FILTERS })
    const [originalTracks, setOriginalTracks] = useState<Track[]>([])
    const [filterResult, setFilterResult] = useState<FilteredSearchResult | null>(null)
    const [filterLoading, setFilterLoading] = useState(false)
    const [filterError, setFilterError] = useState('')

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
        request.current = null

        setValue(text)
        setTracks([])
        setError('')
        setStatus('idle')
        setSearched('')
        setOriginalTracks([])
        setFilterResult(null)
        setDraftFilters({ ...EMPTY_SEARCH_FILTERS })
        setAppliedFilters({ ...EMPTY_SEARCH_FILTERS })
        setFilterError('')
        setFilterLoading(false)
    }

    async function search(input: string) {

        setSelectedTrack(null)

        const term = input.trim()

        request.current?.abort()
        request.current = null

        if (!term) {
            setTracks([])
            setSearched('')
            setOriginalTracks([])
            setFilterResult(null)
            setDraftFilters({ ...EMPTY_SEARCH_FILTERS })
            setAppliedFilters({ ...EMPTY_SEARCH_FILTERS })
            setFilterError('')
            setFilterLoading(false)
            setError('Please enter a song, artist, or keyword.')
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
        setOriginalTracks([])
        setFilterResult(null)
        setDraftFilters({ ...EMPTY_SEARCH_FILTERS })
        setAppliedFilters({ ...EMPTY_SEARCH_FILTERS })
        setFilterError('')
        setFilterLoading(false)

        try {
            const results = await searchCatalog(
                term,
                controller.signal
            )

            if (controller.signal.aborted) return

            setTracks(results)
            setOriginalTracks(results)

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


    // US-003: Fetch the same query using optional filters.
    // draftFilters is only committed to appliedFilters after a successful response.
    async function handleApplyFilters(nextFilters: SearchFiltersType = draftFilters) {
        if (!searched.trim()) return

        request.current?.abort()
        const controller = new AbortController()
        request.current = controller

        setSelectedTrack(null)
        setFilterLoading(true)
        setFilterError('')

        try {
            const result = await searchCatalogFiltered(
                searched,
                nextFilters,
                controller.signal,
            )
            if (controller.signal.aborted || request.current !== controller) return

            setTracks(result.tracks)
            setFilterResult(result)
            setDraftFilters({ ...nextFilters })
            setAppliedFilters({ ...nextFilters })
            setStatus(result.tracks.length > 0 ? 'success' : 'empty')
        } catch (cause) {
            if (controller.signal.aborted || request.current !== controller) return
            // Preserve the previously displayed search results on failure.
            setFilterError(
                cause instanceof Error ? cause.message : 'Unable to apply search filters.',
            )
        } finally {
            if (request.current === controller) {
                request.current = null
                setFilterLoading(false)
            }
        }
    }

    function handleClearFilters() {
        const emptyFilters = { ...EMPTY_SEARCH_FILTERS }
        setDraftFilters(emptyFilters)
        setFilterError('')

        if (!searched.trim()) {
            setAppliedFilters(emptyFilters)
            setFilterResult(null)
            return
        }
        // If filters were never applied, no API request is needed.
        const hasAppliedFilters = Object.values(appliedFilters).some(
            (value) => value !== null,
        )
        if (!hasAppliedFilters) {
            request.current?.abort()
            request.current = null
            setFilterLoading(false)
            setTracks(originalTracks)
            setFilterResult(null)
            setStatus(originalTracks.length ? 'success' : 'empty')
            return
        }

        void handleApplyFilters(emptyFilters)
    }

    // Retain options from the original result set even after filtering.
    // Add provider-returned options when available without losing initial ones.
    const availableArtists = Array.from(new Set([
        ...originalTracks.flatMap((track) => track.artists),
        ...(filterResult?.available_artists ?? []),
    ])).sort((a, b) => a.localeCompare(b))

    const availableVersions = Array.from(new Set([
        ...originalTracks.map((track) => track.version).filter(
            (version): version is string => typeof version === 'string' && version.length > 0,
        ),
        ...(filterResult?.available_versions ?? []),
    ])).sort((a, b) => a.localeCompare(b))

    const hasAppliedFilters = Object.values(appliedFilters).some(
        (value) => value !== null,
    )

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

            {/* US-003: FILTERS – visible after an initial search */}
            {searched && (status === 'success' || status === 'empty') && (
                <>
                    <SearchFilters
                        filters={draftFilters}
                        availableArtists={availableArtists}
                        availableVersions={availableVersions}
                        onChange={setDraftFilters}
                        onApply={() => void handleApplyFilters()}
                        onClear={handleClearFilters}
                        isLoading={filterLoading}
                    />

                    {filterError && (
                        <div className="notice" role="alert">
                            <Icon name="info" size={20} />
                            <div>
                                <strong>Unable to apply filters</strong>
                                <p>{filterError}</p>
                            </div>
                        </div>
                    )}

                    {filterResult && (
                        <div className="search-filter-summary" role="status" aria-live="polite">
                            Showing {filterResult.matched_count} of{' '}
                            {filterResult.candidate_count} retrieved tracks.
                        </div>
                    )}

                    {filterResult?.warnings.map((warning, index) => (
                        <div className="notice" role="status" key={`${index}-${warning}`}>
                            <Icon name="info" size={20} />
                            <p>{warning}</p>
                        </div>
                    ))}
                </>
            )}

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

                    {filterResult && hasAppliedFilters && filterResult.candidate_count > 0 ? (
                        <>
                            <h3>No tracks match your filters</h3>
                            <p>Try adjusting or clearing your filters to see more results.</p>
                        </>
                    ) : (
                        <>
                            <h3>No tracks found</h3>
                            <p>No matching tracks for "{searched}". Try another keyword.</p>
                        </>
                    )}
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
