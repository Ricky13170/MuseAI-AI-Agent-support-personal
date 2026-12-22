import { useEffect, useRef, type RefObject } from 'react'

import type {
    PlayerStatus,
    PlayerController,
} from '../../types/player'

type YouTubeInstance = PlayerController & {
    destroy: () => void
}

type YouTubeEvent = {
    target: YouTubeInstance
}

type YouTubeStateEvent = YouTubeEvent & {
    data: number
}

type YouTubeAPI = {
    Player: new (
        element: HTMLElement,
        options: {
            videoId: string
            width: string
            height: string
            playerVars: {
                autoplay: number
                controls: number
                playsinline: number
                origin: string
            }
            events: {
                onReady: (event: YouTubeEvent) => void
                onStateChange: (event: YouTubeStateEvent) => void
                onError: (event: YouTubeStateEvent) => void
                onAutoplayBlocked: () => void
            }
        }
    ) => YouTubeInstance
}

declare global {
    interface Window {
        YT?: YouTubeAPI
        onYouTubeIframeAPIReady?: () => void
    }
}

let apiPromise: Promise<YouTubeAPI> | null = null

function loadYouTubeAPI(): Promise<YouTubeAPI> {
    if (window.YT?.Player) {
        return Promise.resolve(window.YT)
    }

    if (!apiPromise) {
        apiPromise = new Promise<YouTubeAPI>((resolve, reject) => {
            const script = document.createElement('script')

            const timeout = window.setTimeout(() => {
                fail('YouTube Player API timed out.')
            }, 15000)

            function fail(message: string) {
                window.clearTimeout(timeout)
                script.remove()
                apiPromise = null
                reject(new Error(message))
            }

            window.onYouTubeIframeAPIReady = () => {
                window.clearTimeout(timeout)

                if (window.YT?.Player) {
                    resolve(window.YT)
                } else {
                    fail('YouTube Player API unavailable.')
                }
            }

            script.src = 'https://www.youtube.com/iframe_api'
            script.async = true

            script.onerror = () => {
                fail('Unable to load YouTube Player API.')
            }

            document.head.appendChild(script)
        })
    }

    return apiPromise
}

type PlaybackStatus = Exclude<
    PlayerStatus,
    'idle' | 'resolving' | 'error'
>

interface YouTubePlayerProps {
    videoId: string
    requestId: number
    controllerRef: RefObject<PlayerController | null>

    onStatusChange: (
        id: number,
        status: PlaybackStatus
    ) => void

    onError: (
        id: number,
        message: string
    ) => void

    onProgress: (
        id: number,
        currentTime: number,
        duration: number
    ) => void
}

const playerStates: Partial<Record<number, PlaybackStatus>> = {
    0: 'ended',
    1: 'playing',
    2: 'paused',
    3: 'buffering',
    5: 'ready',
}

const playerErrors: Record<number, string> = {
    2: 'Invalid video reference.',
    5: 'HTML5 player error.',
    100: 'This video is unavailable or private.',
    101: 'The owner does not allow embedded playback.',
    150: 'The owner does not allow embedded playback.',
    153: 'YouTube could not identify the embedding client.',
}

export function YouTubePlayer({
    videoId,
    requestId,
    controllerRef,
    onStatusChange,
    onError,
    onProgress,
}: YouTubePlayerProps) {
    const container = useRef<HTMLDivElement>(null)

    const callbacks = useRef({
        onStatusChange,
        onError,
        onProgress,
    })

    useEffect(() => {
        callbacks.current = {
            onStatusChange,
            onError,
            onProgress,
        }
    }, [onStatusChange, onError, onProgress])

    useEffect(() => {
        let active = true
        let ready = false
        let player: YouTubeInstance | null = null
        let progressTimer: number | null = null

        const host = container.current
        if (!host) return

        const target = document.createElement('div')
        host.appendChild(target)

        const emitProgress = () => {
            if (!active || !player) return

            const currentTime = Number(player.getCurrentTime?.() ?? 0)
            const duration = Number(player.getDuration?.() ?? 0)

            callbacks.current.onProgress(
                requestId,
                currentTime,
                duration
            )
        }

        const startProgressTimer = () => {
            if (progressTimer !== null) return

            progressTimer = window.setInterval(() => {
                emitProgress()
            }, 500)
        }

        const stopProgressTimer = () => {
            if (progressTimer !== null) {
                window.clearInterval(progressTimer)
                progressTimer = null
            }
        }

        const timeout = window.setTimeout(() => {
            if (!active) return

            callbacks.current.onError(
                requestId,
                'YouTube Player initialization timed out.'
            )

            active = false
        }, 25000)

        loadYouTubeAPI()
            .then(YT => {
                if (!active) return

                player = new YT.Player(target, {
                    videoId,
                    width: '100%',
                    height: '200',
                    playerVars: {
                        autoplay: 0,
                        controls: 1,
                        playsinline: 1,
                        origin: window.location.origin,
                    },
                    events: {
                        onReady: event => {
                            if (!active) return

                            window.clearTimeout(timeout)
                            ready = true
                            controllerRef.current = event.target

                            callbacks.current.onStatusChange(
                                requestId,
                                'ready'
                            )

                            emitProgress()
                            startProgressTimer()
                            event.target.playVideo()
                            // AC2 - TEMPORARY TEST

                            // callbacks.current.onStatusChange(
                            //     requestId,
                            //     'autoplay_blocked'
                            // )
                        },

                        onStateChange: event => {
                            if (!active || !ready) return

                            const status = playerStates[event.data]

                            if (status) {
                                callbacks.current.onStatusChange(
                                    requestId,
                                    status
                                )
                            }

                            emitProgress()

                            if (
                                event.data === 1 ||
                                event.data === 2 ||
                                event.data === 3
                            ) {
                                startProgressTimer()
                            } else {
                                stopProgressTimer()
                            }
                        },

                        onError: event => {
                            if (!active) return

                            window.clearTimeout(timeout)
                            stopProgressTimer()

                            callbacks.current.onError(
                                requestId,
                                playerErrors[event.data] ??
                                `YouTube playback error (${event.data}).`
                            )
                        },

                        onAutoplayBlocked: () => {
                            if (!active || !ready) return

                            callbacks.current.onStatusChange(
                                requestId,
                                'autoplay_blocked'
                            )

                            emitProgress()
                            startProgressTimer()
                        },
                    },
                })
            })
            .catch(error => {
                if (!active) return

                window.clearTimeout(timeout)
                stopProgressTimer()

                callbacks.current.onError(
                    requestId,
                    error instanceof Error
                        ? error.message
                        : 'Unable to initialize YouTube Player.'
                )
            })

        return () => {
            active = false
            window.clearTimeout(timeout)
            stopProgressTimer()

            if (controllerRef.current === player) {
                controllerRef.current = null
            }

            player?.destroy()
            host.replaceChildren()
        }
    }, [videoId, requestId, controllerRef])

    return (
        <section
            className="youtube-player"
            aria-label="YouTube video player"
        >
            <div
                ref={container}
                style={{
                    width: '100%',
                    minWidth: 200,
                    minHeight: 200,
                }}
            />
        </section>
    )
}