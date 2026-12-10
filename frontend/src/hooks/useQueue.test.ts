
import {
    afterEach,
    describe,
    expect,
    it,
} from 'vitest'

import {
    act,
    cleanup,
    renderHook,
} from '@testing-library/react'

import { useQueue } from './useQueue'

import type { Track } from '../lib/api'


function createTrack(id: string): Track {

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


afterEach(() => {

    cleanup()

})


describe('US006 - Queue Integration', () => {


    it('advances to the next manual track', () => {

        const A = createTrack('A')
        const B = createTrack('B')
        const C = createTrack('C')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(
                A,
                [A, B, C]
            )

        })

        act(() => {

            expect(
                result.current.next()
            ).toEqual(B)

        })

        expect(
            result.current.currentIndex
        ).toBe(1)

        expect(
            result.current.currentTrack
        ).toEqual(B)

        expect(
            result.current.upcomingTracks
        ).toEqual([C])

    })


    it('reads the latest queue before React rerenders', () => {

        const A = createTrack('A')
        const B = createTrack('B')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(A, [A])

            result.current.addToQueue(B)

            expect(
                result.current.hasUpcomingTracks()
            ).toBe(true)

            expect(
                result.current.next()
            ).toEqual(B)

        })

        expect(
            result.current.currentTrack
        ).toEqual(B)

    })


    it('returns null when the manual queue ends', () => {

        const A = createTrack('A')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(A, [A])

            expect(
                result.current.next()
            ).toBeNull()

        })

        expect(
            result.current.currentTrack
        ).toEqual(A)

        expect(
            result.current.canNext
        ).toBe(false)

    })


    it('appends and selects an autoplay candidate', () => {

        const A = createTrack('A')
        const B = createTrack('B')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(A, [A])

            expect(
                result.current.appendAutoplayTrack(B)
            ).toEqual(B)

        })

        expect(
            result.current.tracks
        ).toEqual([A, B])

        expect(
            result.current.currentIndex
        ).toBe(1)

        expect(
            result.current.currentTrack
        ).toEqual(B)

        expect(
            result.current.upcomingTracks
        ).toEqual([])

    })


    it('never overrides a manual upcoming track', () => {

        const A = createTrack('A')
        const B = createTrack('B')
        const C = createTrack('C')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(A, [A])

            result.current.addToQueue(B)

            expect(
                result.current.appendAutoplayTrack(C)
            ).toBeNull()

        })

        expect(
            result.current.tracks
        ).toEqual([A, B])

        expect(
            result.current.currentTrack
        ).toEqual(A)

        expect(
            result.current.upcomingTracks
        ).toEqual([B])

    })


    it('prevents immediate autoplay repetition', () => {

        const A = createTrack('A')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(A, [A])

            expect(
                result.current.appendAutoplayTrack(A)
            ).toBeNull()

        })

        expect(
            result.current.tracks
        ).toEqual([A])

    })


    it('preserves playback history for Previous', () => {

        const A = createTrack('A')
        const B = createTrack('B')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(A, [A])

            result.current.appendAutoplayTrack(B)

            expect(
                result.current.previous()
            ).toEqual(A)

        })

        expect(
            result.current.currentTrack
        ).toEqual(A)

        expect(
            result.current.upcomingTracks
        ).toEqual([B])

    })


    it('preserves deliberate manual duplicates', () => {

        const A = createTrack('A')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(A, [A])

            result.current.addToQueue(A)

        })

        expect(
            result.current.tracks
        ).toEqual([A, A])

        expect(
            result.current.upcomingTracks
        ).toEqual([A])

    })


    it('clears upcoming tracks without losing the current track', () => {

        const A = createTrack('A')
        const B = createTrack('B')

        const { result } = renderHook(
            () => useQueue()
        )

        act(() => {

            result.current.startQueue(
                A,
                [A, B]
            )

            result.current.clearQueue()

        })

        expect(
            result.current.tracks
        ).toEqual([A])

        expect(
            result.current.currentTrack
        ).toEqual(A)

        expect(
            result.current.canNext
        ).toBe(false)

    })

})
