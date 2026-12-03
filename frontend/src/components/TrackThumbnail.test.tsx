import {
    describe,
    it,
    expect,
} from 'vitest'

import {
    render,
    screen,
    fireEvent,
} from '@testing-library/react'

import { TrackThumbnail } from './TrackThumbnail'

const originalUrl =
    'https://yt3.googleusercontent.com/test-cover'

const trackId = 'xBLe8hb2eTU'

const fallbackUrl =
    `https://i.ytimg.com/vi/${trackId}/hqdefault.jpg`

describe('TrackThumbnail', () => {
    const props = {
        src: originalUrl,
        trackId,
        provider: 'youtube_music',
        alt: 'Test track',
    }

    it('renders the original thumbnail', () => {
        render(<TrackThumbnail {...props} />)

        const image = screen.getByRole('img')

        expect(image.getAttribute('src'))
            .toBe(originalUrl)
    })

    it('retries the original thumbnail once', () => {
        render(<TrackThumbnail {...props} />)

        fireEvent.error(screen.getByRole('img'))

        expect(
            screen.getByRole('img').getAttribute('src')
        ).toBe(`${originalUrl}?muse_retry=1`)
    })

    it('uses the YouTube fallback after retry fails', () => {
        render(<TrackThumbnail {...props} />)

        fireEvent.error(screen.getByRole('img'))
        fireEvent.error(screen.getByRole('img'))

        expect(
            screen.getByRole('img').getAttribute('src')
        ).toBe(fallbackUrl)
    })

    it('renders a placeholder when all sources fail', () => {
        const { container } = render(
            <TrackThumbnail {...props} />
        )

        fireEvent.error(screen.getByRole('img'))
        fireEvent.error(screen.getByRole('img'))
        fireEvent.error(screen.getByRole('img'))

        expect(
            container.querySelector('img')
        ).toBeNull()

        expect(
            container.querySelector(
                '.muse-thumbnail-placeholder'
            )
        ).not.toBeNull()
    })

    it('uses fallback when original thumbnail is missing', () => {
        render(
            <TrackThumbnail
                {...props}
                src={null}
            />
        )

        expect(
            screen.getByRole('img').getAttribute('src')
        ).toBe(fallbackUrl)
    })

    it('does not use YouTube fallback for other providers', () => {
        const { container } = render(
            <TrackThumbnail
                {...props}
                src={null}
                provider="spotify"
            />
        )

        expect(
            container.querySelector('img')
        ).toBeNull()
    })

    it('resets thumbnail state when track changes', () => {
        const { rerender } = render(
            <TrackThumbnail {...props} />
        )

        fireEvent.error(screen.getByRole('img'))
        fireEvent.error(screen.getByRole('img'))

        const newUrl =
            'https://yt3.googleusercontent.com/new-cover'

        rerender(
            <TrackThumbnail
                {...props}
                src={newUrl}
                trackId="s5XOf_A_IcU"
            />
        )

        expect(
            screen.getByRole('img').getAttribute('src')
        ).toBe(newUrl)
    })
})