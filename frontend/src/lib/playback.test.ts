import { describe, it, expect } from 'vitest'
import { checkPlayback } from './playback'
import type { Track } from './api'

const mockTrack: Track = {
    ref: {
        provider: 'youtube_music',
        track_id: 'test-track-001',
    },
    title: 'Test Song',
    artists: ['Test Artist'],
    thumbnail_url: null,
    source_url: 'https://example.com/track-001',
    duration_seconds: 240,
    playback_available: false,
    playback_ref: null,
}

describe('US002 - AC2: Playback Guard', () => {

    it('rejects unavailable playback', () => {
        const result = checkPlayback(mockTrack)

        expect(result).toEqual({
            available: false,
            message: 'In-app playback is not available for this track.',
            sourceUrl: mockTrack.source_url,
        })
    })

    it('rejects playback when reference is missing', () => {
        const result = checkPlayback({
            ...mockTrack,
            playback_available: true,
            playback_ref: null,
        })

        expect(result.available).toBe(false)
    })

    it('rejects whitespace-only playback reference', () => {
        const result = checkPlayback({
            ...mockTrack,
            playback_available: true,
            playback_ref: '   ',
        })

        expect(result.available).toBe(false)
    })

    it('rejects playback when availability is false', () => {
        const result = checkPlayback({
            ...mockTrack,
            playback_available: false,
            playback_ref: 'test-video-id',
        })

        expect(result.available).toBe(false)
    })

    it('accepts eligible playback reference', () => {
        const result = checkPlayback({
            ...mockTrack,
            playback_available: true,
            playback_ref: 'test-video-id',
        })

        expect(result).toEqual({
            available: true,
            playbackRef: 'test-video-id',
        })
    })

    it('handles missing original source URL', () => {
        const result = checkPlayback({
            ...mockTrack,
            source_url: null,
        })

        expect(result).toEqual({
            available: false,
            message: 'In-app playback is not available for this track.',
            sourceUrl: null,
        })
    })
})