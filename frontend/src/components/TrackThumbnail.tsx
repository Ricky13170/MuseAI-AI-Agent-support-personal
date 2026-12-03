import { useState } from 'react'
import { Icon } from './Icon'
import './track-thumbnail.css'

interface TrackThumbnailProps {
    src?: string | null
    trackId?: string | null
    provider?: string
    alt?: string
    className?: string
    size?: number | string
    lazy?: boolean
}

function ThumbnailImage({
    src,
    trackId,
    provider,
    alt = '',
    className = '',
    size = 64,
    lazy = true,
}: TrackThumbnailProps) {
    const [attempt, setAttempt] = useState(0)

    const fallbackUrl =
        trackId &&
            (provider === 'youtube_music' ||
                provider === 'youtube') &&
            /^[a-zA-Z0-9_-]{11}$/.test(trackId)
            ? `https://i.ytimg.com/vi/${trackId}/hqdefault.jpg`
            : null

    const candidates: string[] = []

    if (src) {
        candidates.push(src)

        try {
            const retryUrl = new URL(src)
            retryUrl.searchParams.set('muse_retry', '1')
            candidates.push(retryUrl.toString())
        } catch {
            // Invalid URL: skip retry.
        }
    }

    if (fallbackUrl && !candidates.includes(fallbackUrl)) {
        candidates.push(fallbackUrl)
    }

    const currentSrc = candidates[attempt]

    return (
        <span
            className={`muse-thumbnail ${className}`}
            style={{
                width: size,
                height: size,
            }}
        >
            {currentSrc ? (
                <img
                    key={attempt}
                    src={currentSrc}
                    alt={alt}
                    loading={lazy ? 'lazy' : 'eager'}
                    decoding="async"
                    draggable={false}
                    onError={() => {
                        setAttempt(previous =>
                            Math.min(
                                previous + 1,
                                candidates.length
                            )
                        )
                    }}
                />
            ) : (
                <span
                    className="muse-thumbnail-placeholder"
                    role={alt ? 'img' : undefined}
                    aria-label={alt || undefined}
                    aria-hidden={!alt}
                >
                    <Icon name="music" size={24} />
                </span>
            )}
        </span>
    )
}

export function TrackThumbnail(
    props: TrackThumbnailProps
) {
    return (
        <ThumbnailImage
            key={JSON.stringify([
                props.provider,
                props.trackId,
                props.src,
            ])}
            {...props}
        />
    )
}