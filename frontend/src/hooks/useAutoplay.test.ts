
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest'

import {
    act,
    cleanup,
    renderHook,
    waitFor,
} from '@testing-library/react'

import {
    filterRelatedTracks,
    useAutoplay,
} from './useAutoplay'

import {
    getRelatedTracks,
    type Track,
} from '../lib/api'

import {
    initialPlayerState,
    type PlayerState,
} from '../types/player'


vi.mock('../lib/api', () => ({
    getRelatedTracks: vi.fn(),
}))

const relatedMock =
    vi.mocked(getRelatedTracks)


function createTrack(
    id: string
): Track {

    return {
        ref: {
            provider: 'youtube_music',
            track_id: id,
        },

        title: `Track ${id}`,

        artists: ['Test artist'],

        thumbnail_url: null,

        source_url:
            `https://music.youtube.com/watch?v=${id}`,

        duration_seconds: 200,

        playback_available: false,

        playback_ref: null,
    }
}


function createPlayer(
    track: Track,
    currentTime = 180,
    requestId = 1,
): PlayerState {

    return {
        ...initialPlayerState,

        track,

        status: 'playing',

        requestId,

        currentTime,

        duration: 200,
    }
}



/* =========================================
   MOCK LOCAL STORAGE
========================================= */

function createStorageMock(): Storage {

    const store = new Map<string, string>()

    return {

        get length() {
            return store.size
        },

        getItem(key: string): string | null {
            return store.get(String(key)) ?? null
        },

        setItem(key: string, value: string): void {
            store.set(
                String(key),
                String(value)
            )
        },

        removeItem(key: string): void {
            store.delete(String(key))
        },

        clear(): void {
            store.clear()
        },

        key(index: number): string | null {
            return Array.from(
                store.keys()
            )[index] ?? null
        },

    }
}


/* =========================================
   TEST SETUP
========================================= */

beforeEach(() => {

    vi.stubGlobal(
        'localStorage',
        createStorageMock()
    )

    relatedMock.mockReset()

    relatedMock.mockResolvedValue([])

})


afterEach(() => {

    cleanup()

    vi.unstubAllGlobals()

})



describe('US006 - Autoplay Engine', () => {


    it('enables autoplay by default', () => {

        const { result } = renderHook(
            () => useAutoplay(
                initialPlayerState,
                []
            )
        )

        expect(
            result.current.enabled
        ).toBe(true)

    })


    it('persists autoplay setting', () => {

        const { result, unmount } =
            renderHook(
                () => useAutoplay(
                    initialPlayerState,
                    []
                )
            )

        act(() => {
            result.current.setEnabled(false)
        })

        expect(
            localStorage.getItem(
                'musicmind.autoplay.v1'
            )
        ).toBe('false')

        unmount()

        const next = renderHook(
            () => useAutoplay(
                initialPlayerState,
                []
            )
        )

        expect(
            next.result.current.enabled
        ).toBe(false)

    })


    it('prefetches related tracks when playback starts', async () => {

        const track = createTrack('A')

        relatedMock.mockResolvedValue([
            createTrack('B'),
        ])

        const { result } = renderHook(
            () => useAutoplay(
                createPlayer(track, 0),
                []
            )
        )

        await waitFor(() => {
            expect(
                result.current.status
            ).toBe('ready')
        })

        expect(
            relatedMock
        ).toHaveBeenCalledTimes(1)

    })


    it('prefetches related tracks only once', async () => {

        const track = createTrack('A')

        const candidate = createTrack('B')

        relatedMock.mockResolvedValue([
            candidate,
        ])

        const { result, rerender } =
            renderHook(

                ({ time }) => useAutoplay(
                    createPlayer(track, time),
                    []
                ),

                {
                    initialProps: {
                        time: 180,
                    },
                }
            )

        await waitFor(() => {

            expect(
                result.current.status
            ).toBe('ready')

        })

        rerender({
            time: 190,
        })

        rerender({
            time: 195,
        })

        expect(
            relatedMock
        ).toHaveBeenCalledTimes(1)

        expect(
            result.current.tracks
        ).toEqual([candidate])

    })


    it('prioritizes the manual queue', async () => {

        const current = createTrack('A')

        const upcoming = createTrack('B')

        const { result } = renderHook(
            () => useAutoplay(
                createPlayer(current),
                [upcoming]
            )
        )

        let next: Track | null = null

        await act(async () => {

            next =
                await result.current.getNextTrack(1)

        })

        expect(next).toBeNull()

        expect(
            relatedMock
        ).not.toHaveBeenCalled()

    })


    it('filters duplicate and excluded tracks', () => {

        const current = createTrack('A')

        const queued = createTrack('B')

        const recent = createTrack('C')

        const valid = createTrack('D')

        const result = filterRelatedTracks(

            [
                current,
                queued,
                recent,
                valid,
                valid,
            ],

            current,

            [queued],

            [
                JSON.stringify([
                    'youtube_music',
                    'C',
                ]),
            ]

        )

        expect(result).toEqual([valid])

    })


    it('reuses prefetched tracks', async () => {

        const track = createTrack('A')

        const candidate = createTrack('B')

        relatedMock.mockResolvedValue([
            candidate,
        ])

        const { result } = renderHook(
            () => useAutoplay(
                createPlayer(track),
                []
            )
        )

        await waitFor(() => {

            expect(
                result.current.status
            ).toBe('ready')

        })

        let next: Track | null = null

        await act(async () => {

            next =
                await result.current.getNextTrack(1)

        })

        expect(next).toEqual(candidate)

        expect(
            relatedMock
        ).toHaveBeenCalledTimes(1)

    })


    it('handles empty related results', async () => {

        relatedMock.mockResolvedValue([])

        const { result } = renderHook(
            () => useAutoplay(
                createPlayer(createTrack('A')),
                []
            )
        )

        await waitFor(() => {

            expect(
                result.current.status
            ).toBe('empty')

        })

        expect(
            result.current.tracks
        ).toEqual([])

    })


    it('handles provider errors without retry loops', async () => {

        relatedMock.mockRejectedValue(
            new Error('Provider timeout')
        )

        const { result, rerender } =
            renderHook(

                ({ time }) => useAutoplay(
                    createPlayer(
                        createTrack('A'),
                        time
                    ),
                    []
                ),

                {
                    initialProps: {
                        time: 180,
                    },
                }
            )

        await waitFor(() => {

            expect(
                result.current.status
            ).toBe('error')

        })

        expect(
            result.current.error
        ).toBe('Provider timeout')

        rerender({
            time: 190,
        })

        expect(
            relatedMock
        ).toHaveBeenCalledTimes(1)

    })


    it('ignores stale results after autoplay is disabled', async () => {

        let resolveRequest!:
            (tracks: Track[]) => void

        relatedMock.mockImplementation(
            () => new Promise<Track[]>(
                resolve => {
                    resolveRequest = resolve
                }
            )
        )

        const { result } = renderHook(
            () => useAutoplay(
                createPlayer(createTrack('A')),
                []
            )
        )

        await waitFor(() => {

            expect(
                relatedMock
            ).toHaveBeenCalledTimes(1)

        })

        const signal =
            relatedMock.mock.calls[0][2]

        act(() => {

            result.current.setEnabled(false)

        })

        expect(signal?.aborted).toBe(true)

        await act(async () => {

            resolveRequest([
                createTrack('B'),
            ])

        })

        expect(
            result.current.enabled
        ).toBe(false)

        expect(
            result.current.tracks
        ).toEqual([])

        expect(
            result.current.status
        ).toBe('idle')

    })


    it('discards related results when the manual queue changes', async () => {

        let resolveRequest!:
            (tracks: Track[]) => void

        relatedMock.mockImplementation(
            () => new Promise<Track[]>(
                resolve => {
                    resolveRequest = resolve
                }
            )
        )

        const player =
            createPlayer(createTrack('A'))

        const { result, rerender } =
            renderHook(

                ({ upcoming }) => useAutoplay(
                    player,
                    upcoming
                ),

                {
                    initialProps: {
                        upcoming: [] as Track[],
                    },
                }
            )

        await waitFor(() => {

            expect(
                relatedMock
            ).toHaveBeenCalledTimes(1)

        })

        const signal =
            relatedMock.mock.calls[0][2]

        rerender({
            upcoming: [
                createTrack('MANUAL'),
            ],
        })

        expect(signal?.aborted).toBe(true)

        await act(async () => {

            resolveRequest([
                createTrack('B'),
            ])

        })

        expect(
            result.current.tracks
        ).toEqual([])

        expect(
            result.current.status
        ).toBe('idle')

    })

})
