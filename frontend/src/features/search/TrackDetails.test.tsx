import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { TrackDetails } from './TrackDetails'
import type { Track } from '../../lib/api'

const mockTrack: Track = {
    ref: {
        provider: 'youtube_music',
        track_id: 'xBLe8hb2eTU',
    },
    title: 'Nếu Ngày Ấy',
    artists: ['SOOBIN'],
    thumbnail_url: null,
    source_url: 'https://music.youtube.com/watch?v=xBLe8hb2eTU',
    duration_seconds: 293,
    playback_available: false,
    playback_ref: null,
}

describe('US002 - AC1: Track Metadata', () => {
    it('displays required track metadata', () => {
        render(
            <TrackDetails
                track={mockTrack}
                onClose={vi.fn()}
            />
        )

        expect(screen.getByRole('dialog')).toBeInTheDocument()
        expect(screen.getByText('Nếu Ngày Ấy')).toBeInTheDocument()
        expect(screen.getByText('SOOBIN')).toBeInTheDocument()
        expect(screen.getByText('xBLe8hb2eTU')).toBeInTheDocument()

        expect(
            screen.getByRole('link', { name: 'Open source' })
        ).toHaveAttribute('href', mockTrack.source_url)
    })

    it('updates metadata when selected track changes', () => {
        const { rerender } = render(
            <TrackDetails
                track={mockTrack}
                onClose={vi.fn()}
            />
        )

        const anotherTrack: Track = {
            ...mockTrack,
            ref: {
                provider: 'youtube_music',
                track_id: 'test-track-002',
            },
            title: 'Another song',
            artists: ['Another artist'],
            source_url: 'https://example.com/track-002',
        }

        rerender(
            <TrackDetails
                track={anotherTrack}
                onClose={vi.fn()}
            />
        )

        expect(screen.getByText('Another song')).toBeInTheDocument()
        expect(screen.getByText('Another artist')).toBeInTheDocument()
        expect(screen.getByText('test-track-002')).toBeInTheDocument()
        expect(screen.queryByText('Nếu Ngày Ấy')).not.toBeInTheDocument()
    })

    it('calls onClose when close button is clicked', () => {
        const onClose = vi.fn()

        render(
            <TrackDetails
                track={mockTrack}
                onClose={onClose}
            />
        )

        fireEvent.click(
            screen.getByRole('button', { name: 'Close dialog' })
        )

        expect(onClose).toHaveBeenCalledTimes(1)
    })
})

describe('US002 - AC2: Playback Availability', () => {

    it('shows limitation when Play is clicked', () => {
        render(
            <TrackDetails
                track={mockTrack}
                onClose={vi.fn()}
            />
        )

        fireEvent.click(
            screen.getByRole('button', { name: 'Play track' })
        )

        expect(screen.getByRole('status')).toHaveTextContent(
            'In-app playback is not available for this track.'
        )
    })

    it('offers original source when playback is unavailable', () => {
        render(
            <TrackDetails
                track={mockTrack}
                onClose={vi.fn()}
            />
        )

        fireEvent.click(
            screen.getByRole('button', { name: 'Play track' })
        )

        expect(
            screen.getByRole('link', { name: 'Open source' })
        ).toHaveAttribute('href', mockTrack.source_url)
    })

    it('does not create a fake link when source is missing', () => {
        render(
            <TrackDetails
                track={{
                    ...mockTrack,
                    source_url: null,
                }}
                onClose={vi.fn()}
            />
        )

        fireEvent.click(
            screen.getByRole('button', { name: 'Play track' })
        )

        expect(
            screen.queryByRole('link', { name: 'Open source' })
        ).not.toBeInTheDocument()

        expect(
            screen.getByText('Original source unavailable')
        ).toBeInTheDocument()
    })

    it('does not claim playback succeeded for eligible tracks', () => {
        render(
            <TrackDetails
                track={{
                    ...mockTrack,
                    playback_available: true,
                    playback_ref: 'test-video-id',
                }}
                onClose={vi.fn()}
            />
        )

        fireEvent.click(
            screen.getByRole('button', { name: 'Play track' })
        )

        expect(screen.getByRole('status')).toHaveTextContent(
            'In-app player is not implemented yet.'
        )
    })
})