import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'

// Mock API
vi.mock('../../lib/api', () => ({ searchCatalog: vi.fn(), searchCatalogFiltered: vi.fn() }))

import { searchCatalog, searchCatalogFiltered, type Track } from '../../lib/api'
import type { SearchFilters as SearchFiltersType, FilteredSearchResult } from '../../types/search'
import { Discover } from './SearchPanel'

const mockSearch = vi.mocked(searchCatalog)
const mockFilteredSearch = vi.mocked(searchCatalogFiltered)

// MOCK DATA
const mockTracks: Track[] = [
    {
        ref: {
            provider: 'youtube',
            track_id: 'track-1',
        },
        title: 'Love Song A',
        artists: ['IU'],
        duration_seconds: 240,
        version: 'studio',
        thumbnail_url: null,
        source_url: 'https://example.com/a',
        playback_available: false,
        playback_ref: null,
    },
    {
        ref: {
            provider: 'youtube',
            track_id: 'track-2',
        },
        title: 'Love Song B',
        artists: ['BTS'],
        duration_seconds: 180,
        version: 'live',
        thumbnail_url: null,
        source_url: 'https://example.com/b',
        playback_available: false,
        playback_ref: null,
    },
    {
        ref: {
            provider: 'youtube',
            track_id: 'track-3',
        },
        title: 'Love Song C',
        artists: ['IU', 'SUGA'],
        duration_seconds: null,
        version: null,
        thumbnail_url: null,
        source_url: 'https://example.com/c',
        playback_available: false,
        playback_ref: null,
    },
]

// TEST HELPERS

function makeResponse(
    filters: SearchFiltersType,
    matchedTracks: Track[],
    warnings: string[] = []): FilteredSearchResult {
    return {
        tracks: matchedTracks,
        candidate_count: mockTracks.length,
        matched_count: matchedTracks.length,
        excluded_missing_metadata_count:
            warnings.length > 0 ? 1 : 0,
        available_artists: ['BTS', 'IU', 'SUGA'],
        available_versions: ['live', 'studio'],
        applied_filters: filters,
        warnings,
        scope: 'retrieved_candidates',
    }
}

// Execute initial search through the real Discover UI
async function performSearch(user: ReturnType<typeof userEvent.setup>, query: string = 'love') {
    await user.type(
        screen.getByRole('textbox', { name: /search tracks and artists/i }),
        query)

    await user.click(
        screen.getByRole('button', {
            name: /^search$/i,
        }),
    )
    await screen.findByRole('region', { name: /search results/i })
}

async function applyFilters(
    user: ReturnType<typeof userEvent.setup>,
) {
    await user.click(
        screen.getByRole('button', {
            name: /apply filters/i,
        }),
    )
}

// GLOBAL SETUP
beforeEach(() => {
    vi.resetAllMocks()

    // Default initial search returns three tracks.
    mockSearch.mockResolvedValue(mockTracks)
})

// US-001 AC3: SEARCH ERROR HANDLING

describe('US-001 AC3 - Search error handling', () => {
    it('shows Empty State when provider returns no tracks', async () => {
        // Arrange
        mockSearch.mockResolvedValue([])

        render(<Discover query="" />)

        const user = userEvent.setup()

        // Act
        await user.type(
            screen.getByRole('textbox', {
                name: /search tracks and artists/i,
            }),
            'unknown song',
        )

        await user.click(
            screen.getByRole('button', {
                name: /^search$/i,
            }),
        )

        // Assert
        expect(
            await screen.findByText('No tracks found'),
        ).toBeInTheDocument()

        expect(mockSearch).toHaveBeenCalledTimes(1)

        expect(mockSearch).toHaveBeenCalledWith(
            'unknown song',
            expect.any(AbortSignal),
        )

        expect(
            screen.queryByRole('region', {
                name: 'Search results',
            }),
        ).not.toBeInTheDocument()
    })

    it('shows Error State when provider times out', async () => {
        // Arrange
        mockSearch.mockRejectedValue(
            new Error(
                'Music provider timed out. Please try again.',
            ),
        )

        render(<Discover query="" />)

        const user = userEvent.setup()

        // Act
        await user.type(
            screen.getByRole('textbox', {
                name: /search tracks and artists/i,
            }),
            'Den Vau',
        )

        await user.click(
            screen.getByRole('button', {
                name: /^search$/i,
            }),
        )

        // Assert
        expect(await screen.findByText('Unable to search')).toBeInTheDocument()

        expect(
            screen.getByText(
                'Music provider timed out. Please try again.',
            ),
        ).toBeInTheDocument()

        expect(mockSearch).toHaveBeenCalledTimes(1)

        expect(
            screen.queryByRole('region', {
                name: 'Search results',
            }),
        ).not.toBeInTheDocument()
    })
})

// US-003 AC1: FILTER MUSIC SEARCH

describe('US-003 AC1 - Filter music search', () => {
    it('filters tracks by artist', async () => {
        const user = userEvent.setup()

        mockFilteredSearch.mockImplementation(
            async (_, filters) =>
                makeResponse(filters, [
                    mockTracks[0],
                    mockTracks[2],
                ]),
        )

        render(<Discover query="" />)

        await performSearch(user)

        // Select artist
        await user.selectOptions(
            screen.getByRole('combobox', {
                name: /artist/i,
            }),
            'IU',
        )

        await applyFilters(user)

        // Verify API arguments
        expect(mockFilteredSearch).toHaveBeenCalledWith(
            'love',
            expect.objectContaining({
                artist: 'IU',
                min_duration_seconds: null,
                max_duration_seconds: null,
                version: null,
            }),
            expect.any(AbortSignal),
        )

        // Verify result summary
        expect(
            await screen.findByText(
                /showing 2 of 3 retrieved tracks/i,
            ),
        ).toBeInTheDocument()

        const results = screen.getByRole('region', { name: /search results/i })

        expect(within(results).getByText('Love Song A')).toBeInTheDocument()

        expect(within(results).getByText('Love Song C')).toBeInTheDocument()

        expect(within(results).queryByText('Love Song B')).not.toBeInTheDocument()
    })

    it('filters tracks by duration', async () => {
        const user = userEvent.setup()

        mockFilteredSearch.mockImplementation(
            async (_, filters) =>
                makeResponse(filters, [mockTracks[0]]),
        )

        render(<Discover query="" />)

        await performSearch(user)

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: /duration/i,
            }),
            'medium',
        )

        await applyFilters(user)

        expect(mockFilteredSearch).toHaveBeenCalledWith(
            'love',
            expect.objectContaining({
                min_duration_seconds: 180,
                max_duration_seconds: 300,
            }),
            expect.any(AbortSignal),
        )

        expect(
            await screen.findByText(
                /showing 1 of 3 retrieved tracks/i,
            ),
        ).toBeInTheDocument()
    })

    it('combines artist, duration and version filters', async () => {
        const user = userEvent.setup()

        mockFilteredSearch.mockImplementation(
            async (_, filters) =>
                makeResponse(filters, [mockTracks[0]]),
        )

        render(<Discover query="" />)

        await performSearch(user)

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: /artist/i,
            }),
            'IU',
        )

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: /duration/i,
            }),
            'medium',
        )

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: /version/i,
            }),
            'studio',
        )

        await applyFilters(user)

        expect(mockFilteredSearch).toHaveBeenCalledWith(
            'love',
            {
                artist: 'IU',
                min_duration_seconds: 180,
                max_duration_seconds: 300,
                version: 'studio',
            },
            expect.any(AbortSignal),
        )

        expect(
            await screen.findByText(
                /showing 1 of 3 retrieved tracks/i,
            ),
        ).toBeInTheDocument()
    })

    it('shows an empty state when filters match no tracks', async () => {
        const user = userEvent.setup()

        mockFilteredSearch.mockImplementation(
            async (_, filters) =>
                makeResponse(filters, []),
        )

        render(<Discover query="" />)

        await performSearch(user)

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: /artist/i,
            }),
            'BTS',
        )

        await applyFilters(user)

        expect(
            await screen.findByText(
                'No tracks match your filters',
            ),
        ).toBeInTheDocument()

        expect(
            screen.queryByRole('region', {
                name: /search results/i,
            }),
        ).not.toBeInTheDocument()
    })
})

// US-003 AC2: MISSING METADATA
describe('US-003 AC2 - Missing metadata handling', () => {
    it('displays a warning when metadata is missing', async () => {
        const user = userEvent.setup()

        const warning =
            '1 track(s) could not be evaluated because required metadata was missing.'

        mockFilteredSearch.mockImplementation(
            async (_, filters) =>
                makeResponse(
                    filters,
                    [mockTracks[0]],
                    [warning],
                ),
        )

        render(<Discover query="" />)

        await performSearch(user)

        await user.selectOptions(
            screen.getByRole('combobox', {
                name: /duration/i,
            }),
            'medium',
        )

        await applyFilters(user)

        expect(
            await screen.findByText(warning),
        ).toBeInTheDocument()

        expect(
            screen.getByText(
                /showing 1 of 3 retrieved tracks/i,
            ),
        ).toBeInTheDocument()
    })
})

// US-003 AC3: CLEAR FILTERS
describe('US-003 AC3 - Clear filters', () => {
    it('restores unfiltered results', async () => {
        const user = userEvent.setup()

        mockFilteredSearch.mockImplementation(
            async (_, filters) => {
                if (filters.artist === 'IU') {
                    return makeResponse(filters, [
                        mockTracks[0],
                        mockTracks[2],
                    ])
                }

                return makeResponse(filters, mockTracks)
            },
        )

        render(<Discover query="" />)

        await performSearch(user)

        // Apply artist filter
        await user.selectOptions(
            screen.getByRole('combobox', {
                name: /artist/i,
            }),
            'IU',
        )

        await applyFilters(user)

        expect(
            await screen.findByText(
                /showing 2 of 3 retrieved tracks/i,
            ),
        ).toBeInTheDocument()

        // Clear filters
        await user.click(
            screen.getByRole('button', {
                name: /clear filters/i,
            }),
        )

        await waitFor(() => {
            expect(mockFilteredSearch).toHaveBeenLastCalledWith(
                'love',
                {
                    artist: null,
                    min_duration_seconds: null,
                    max_duration_seconds: null,
                    version: null,
                },
                expect.any(AbortSignal),
            )
        })

        expect(await screen.findByText(/showing 3 of 3 retrieved tracks/i)).toBeInTheDocument()
        expect(screen.getByRole('combobox', { name: /artist/i })).toHaveValue('')

        const results = screen.getByRole('region', { name: /search results/i })
        expect(within(results).getByText('Love Song B')).toBeInTheDocument()
    })
})

// US-003: FILTER API ERROR HANDLING
describe('US-003 - Filter error handling', () => {
    it('preserves previous results when filter API fails', async () => {
        const user = userEvent.setup()

        mockFilteredSearch.mockRejectedValue(new Error('Filter request failed'))

        render(<Discover query="" />)

        await performSearch(user)

        await user.selectOptions(screen.getByRole('combobox', { name: /artist/i }), 'IU')

        await applyFilters(user)

        expect(await screen.findByText('Filter request failed')).toBeInTheDocument()

        // US-001 search results must remain visible
        const results = screen.getByRole('region', {
            name: /search results/i,
        })

        expect(
            within(results).getByText('Love Song B'),
        ).toBeInTheDocument()
    })
})

// US-002: TRACK DETAILS REGRESSION

describe('US-002 - Track Details regression', () => {
    it('opens Track Details after filtering', async () => {
        const user = userEvent.setup()

        mockFilteredSearch.mockImplementation(
            async (_, filters) =>
                makeResponse(filters, [mockTracks[0]]),
        )

        render(<Discover query="" />)

        await performSearch(user)
        await user.selectOptions(screen.getByRole('combobox', { name: /artist/i }), 'IU')
        await applyFilters(user)

        expect(await screen.findByText(/showing 1 of 3 retrieved tracks/i)).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Love Song A' }))

        expect(
            screen.getByRole('dialog'),
        ).toBeInTheDocument()
    })
})
