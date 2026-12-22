
import {
    describe,
    expect,
    it,
} from 'vitest'

import { findActiveLine } from './useLyricsSync'

import type { LyricsLine } from '../types/lyrics'


const lines: LyricsLine[] = [
    {
        start_seconds: 0,
        end_seconds: 15.39,
        text: '♪',
    },
    {
        start_seconds: 15.39,
        end_seconds: 20,
        text: 'Example line one',
    },
    {
        start_seconds: 20,
        end_seconds: 25,
        text: 'Example line two',
    },
    {
        start_seconds: 25,
        end_seconds: 30,
        text: 'Example line three',
    },
]


describe('Lyrics synchronization', () => {

    it('returns -1 when lyrics are empty', () => {

        expect(
            findActiveLine([], 10)
        ).toBe(-1)
    })


    it('highlights the instrumental intro', () => {

        expect(
            findActiveLine(lines, 0)
        ).toBe(0)
    })


    it('selects the correct lyric line', () => {

        expect(
            findActiveLine(lines, 17)
        ).toBe(1)
    })


    it('switches at the exact timestamp', () => {

        expect(
            findActiveLine(lines, 15.39)
        ).toBe(1)
    })


    it('supports forward seeking', () => {

        expect(
            findActiveLine(lines, 27)
        ).toBe(3)
    })


    it('supports backward seeking', () => {

        expect(
            findActiveLine(lines, 4)
        ).toBe(0)
    })


    it('handles playback before the first line', () => {

        expect(
            findActiveLine(lines.slice(1), 5)
        ).toBe(-1)
    })


    it('handles the end of lyrics', () => {

        expect(
            findActiveLine(lines, 35)
        ).toBe(-1)
    })


    it('rejects invalid playback time', () => {

        expect(
            findActiveLine(lines, NaN)
        ).toBe(-1)
    })


    it('handles silence between lyric lines', () => {

        const gap: LyricsLine[] = [
            {
                start_seconds: 0,
                end_seconds: 5,
                text: 'Example',
            },
            {
                start_seconds: 10,
                end_seconds: 15,
                text: 'Example two',
            },
        ]

        expect(
            findActiveLine(gap, 7)
        ).toBe(-1)
    })


    it('supports lyrics without an end timestamp', () => {

        expect(
            findActiveLine(
                [
                    {
                        start_seconds: 10,
                        end_seconds: null,
                        text: 'Last line',
                    },
                ],
                15
            )
        ).toBe(0)
    })
})
