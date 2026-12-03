import { describe, it, expect, vi } from 'vitest'
import {
    render,
    screen,
    fireEvent,
    within,
} from '@testing-library/react'
import { GlobalSearchResults } from './GlobalSearchResults'
import { Discover } from './SearchPanel'
import { searchCatalog, type Track } from '../../lib/api'

vi.mock('../../lib/api', () => ({
    searchCatalog: vi.fn(),
}))

const firstTrack: Track = {
    ref: {
        provider: 'youtube_music',
        track_id: 'ID_001',
    },
    title: 'Same Song',
    artists: ['Same Artist'],
    thumbnail_url: null,
    source_url: 'https://music.youtube.com/watch?v=ID_001',
    duration_seconds: 240,
    playback_available: false,
    playback_ref: null,
}

const secondTrack: Track = {
    ...firstTrack,
    ref: {
        provider: 'youtube_music',
        track_id: 'ID_002',
    },
    source_url: 'https://music.youtube.com/watch?v=ID_002',
}

const thirdTrack: Track = {
    ...firstTrack,
    ref: {
        provider: 'youtube',
        track_id: 'ID_001',
    },
    source_url: 'https://www.youtube.com/watch?v=ID_001',
}

describe('US002 - AC3: Track Identity', () => {

    it('preserves distinct recordings in Global Search', async () => {
        vi.mocked(searchCatalog).mockResolvedValue([
            firstTrack,
            secondTrack,
            thirdTrack,
        ])

        render(
            <GlobalSearchResults query="Same Song" />
        )

        const results = await screen.findAllByRole(
            'button',
            { name: 'Same Song' }
        )

        expect(results).toHaveLength(3)

        fireEvent.click(results[0])

        let dialog = screen.getByRole('dialog')

        expect(
            within(dialog).getByText('ID_001')
        ).toBeInTheDocument()

        expect(
            within(dialog).getByRole('link', {
                name: 'Open source',
            })
        ).toHaveAttribute('href', firstTrack.source_url)

        fireEvent.click(
            within(dialog).getByRole('button', {
                name: 'Close dialog',
            })
        )

        fireEvent.click(results[1])

        dialog = screen.getByRole('dialog')

        expect(
            within(dialog).getByText('ID_002')
        ).toBeInTheDocument()

        expect(
            within(dialog).getByRole('link', {
                name: 'Open source',
            })
        ).toHaveAttribute('href', secondTrack.source_url)

        fireEvent.click(
            within(dialog).getByRole('button', {
                name: 'Close dialog',
            })
        )

        fireEvent.click(results[2])

        dialog = screen.getByRole('dialog')

        expect(
            within(dialog).getByText('ID_001')
        ).toBeInTheDocument()

        expect(
            within(dialog).getByRole('link', {
                name: 'Open source',
            })
        ).toHaveAttribute('href', thirdTrack.source_url)
    })

    it('preserves distinct recordings in Discover', async () => {
        vi.mocked(searchCatalog).mockResolvedValue([
            firstTrack,
            secondTrack,
        ])

        render(<Discover query="Same Song" />)

        fireEvent.click(
            screen.getByRole('button', { name: 'Search' })
        )

        const results = await screen.findAllByRole(
            'button',
            { name: 'Same Song' }
        )

        expect(results).toHaveLength(2)

        fireEvent.click(results[1])

        const dialog = screen.getByRole('dialog')

        expect(
            within(dialog).getByText('ID_002')
        ).toBeInTheDocument()

        expect(
            within(dialog).getByRole('link', {
                name: 'Open source',
            })
        ).toHaveAttribute('href', secondTrack.source_url)
    })
})