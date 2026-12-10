import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react'

import {
    getRelatedTracks,
    type Track,
} from '../lib/api'

import type {
    PlayerState,
} from '../types/player'

import { useStored } from './useStored'


/* =========================================
   AUTOPLAY CONFIGURATION
========================================= */

const AUTOPLAY_STORAGE_KEY =
    'musicmind.autoplay.v1'

const RELATED_TRACK_LIMIT = 10

const PREFETCH_THRESHOLD = 20

const RECENT_TRACK_LIMIT = 50

const REQUEST_TIMEOUT = 15000


/* =========================================
   AUTOPLAY TYPES
========================================= */

export type AutoplayStatus =
    | 'idle'
    | 'loading'
    | 'ready'
    | 'empty'
    | 'error'

interface AutoplayState {
    tracks: Track[]
    status: AutoplayStatus
    error: string | null
}

interface AutoplayContext {
    key: string
    enabled: boolean
    player: PlayerState
    upcomingTracks: Track[]
}

interface AutoplayRequest {
    key: string
    controller: AbortController
    promise: Promise<Track[]>
}


/* =========================================
   INITIAL STATE
========================================= */

const initialState: AutoplayState = {
    tracks: [],
    status: 'idle',
    error: null,
}


/* =========================================
   TRACK IDENTITY
========================================= */

function trackKey(track: Track): string {

    return JSON.stringify([
        track.ref.provider,
        track.ref.track_id,
    ])
}


/* =========================================
   FILTER RELATED TRACKS
========================================= */

export function filterRelatedTracks(
    candidates: Track[],
    currentTrack: Track | null,
    upcomingTracks: Track[],
    recentTracks: string[],
): Track[] {

    const excluded = new Set<string>([
        ...recentTracks,
        ...upcomingTracks.map(trackKey),
    ])

    if (currentTrack) {
        excluded.add(
            trackKey(currentTrack)
        )
    }

    const result: Track[] = []

    for (const track of candidates) {

        if (
            !track?.ref?.track_id ||
            !track.title?.trim()
        ) {
            continue
        }

        // Current playback engine supports
        // YouTube Music only.

        if (
            track.ref.provider !==
            'youtube_music'
        ) {
            continue
        }

        const key = trackKey(track)

        if (excluded.has(key)) {
            continue
        }

        excluded.add(key)

        result.push(track)

        if (
            result.length >=
            RELATED_TRACK_LIMIT
        ) {
            break
        }
    }

    return result
}


/* =========================================
   AUTOPLAY HOOK
========================================= */

export function useAutoplay(
    playerState: PlayerState,
    upcomingTracks: Track[],
) {

    const [enabled, setEnabled] =
        useStored<boolean>(
            AUTOPLAY_STORAGE_KEY,
            true
        )

    const autoplayEnabled =
        enabled !== false

    const [state, setState] =
        useState<AutoplayState>(
            initialState
        )

    const stateRef =
        useRef<AutoplayState>(
            initialState
        )

    const recentTracks =
        useRef<string[]>([])

    const requestRef =
        useRef<AutoplayRequest | null>(
            null
        )

    const generationRef =
        useRef(0)


    /* =========================================
       PLAYBACK CONTEXT
    ========================================= */

    const currentTrackKey =
        playerState.track
            ? trackKey(playerState.track)
            : null

    const contextKey = JSON.stringify([
        autoplayEnabled,
        playerState.requestId,
        currentTrackKey,
        upcomingTracks.map(trackKey),
    ])

    const contextRef =
        useRef<AutoplayContext>({
            key: contextKey,
            enabled: autoplayEnabled,
            player: playerState,
            upcomingTracks,
        })


    /* =========================================
       UPDATE AUTOPLAY STATE
    ========================================= */

    const publish = useCallback(
        (next: AutoplayState) => {

            stateRef.current = next

            setState(next)

        },
        []
    )


    /* =========================================
       CANCEL ACTIVE REQUEST
    ========================================= */

    const cancelRequest = useCallback(
        () => {

            generationRef.current += 1

            requestRef.current
                ?.controller.abort()

            requestRef.current = null

        },
        []
    )


    /* =========================================
       RESET WHEN CONTEXT CHANGES
    ========================================= */

    useLayoutEffect(() => {

        const changed =
            contextRef.current.key !==
            contextKey

        if (changed) {

            cancelRequest()

            publish(initialState)
        }

        contextRef.current = {
            key: contextKey,
            enabled: autoplayEnabled,
            player: playerState,
            upcomingTracks,
        }

    }, [
        contextKey,
        autoplayEnabled,
        playerState,
        upcomingTracks,
        cancelRequest,
        publish,
    ])


    /* =========================================
       RECENTLY PLAYED TRACKS
    ========================================= */

    useEffect(() => {

        const track = playerState.track

        if (
            !track ||
            playerState.status !== 'playing'
        ) {
            return
        }

        const key = trackKey(track)

        recentTracks.current = [
            key,

            ...recentTracks.current.filter(
                item => item !== key
            ),
        ].slice(
            0,
            RECENT_TRACK_LIMIT
        )

    }, [
        currentTrackKey,
        playerState.track,
        playerState.status,
    ])


    /* =========================================
       FETCH RELATED TRACKS
    ========================================= */

    const loadRelatedTracks = useCallback(
        async (): Promise<Track[]> => {

            const context =
                contextRef.current

            const track =
                context.player.track

            // Manual queue always has priority.

            if (
                !context.enabled ||
                !track ||
                context.upcomingTracks.length > 0
            ) {
                return []
            }

            if (
                track.ref.provider !==
                'youtube_music'
            ) {
                return []
            }


            /* REUSE ACTIVE REQUEST */

            const activeRequest =
                requestRef.current

            if (
                activeRequest &&
                activeRequest.key === context.key
            ) {
                return activeRequest.promise
            }


            /* REUSE COMPLETED RESULT */

            if (
                stateRef.current.status === 'ready'
            ) {
                return stateRef.current.tracks
            }

            if (
                stateRef.current.status === 'empty' ||
                stateRef.current.status === 'error'
            ) {
                return []
            }


            /* CREATE REQUEST */

            const generation =
                ++generationRef.current

            const controller =
                new AbortController()

            let timedOut = false

            publish({
                tracks: [],
                status: 'loading',
                error: null,
            })


            const timeout =
                window.setTimeout(() => {

                    timedOut = true

                    controller.abort()

                }, REQUEST_TIMEOUT)


            const isCurrentRequest = () => {

                return (
                    generation ===
                    generationRef.current &&

                    contextRef.current.key ===
                    context.key &&

                    contextRef.current.enabled &&

                    contextRef.current
                        .upcomingTracks.length === 0
                )
            }


            /* EXECUTE REQUEST */

            const promise = Promise.resolve()
                .then(async (): Promise<Track[]> => {

                    try {

                        const candidates =
                            await getRelatedTracks(
                                track.ref.track_id,
                                RELATED_TRACK_LIMIT,
                                controller.signal
                            )

                        if (!isCurrentRequest()) {
                            return []
                        }

                        if (timedOut) {
                            throw new Error(
                                'Related tracks request timed out.'
                            )
                        }

                        if (controller.signal.aborted) {
                            return []
                        }

                        const latest =
                            contextRef.current

                        const filtered =
                            filterRelatedTracks(
                                candidates,
                                latest.player.track,
                                latest.upcomingTracks,
                                recentTracks.current
                            )

                        publish({
                            tracks: filtered,

                            status:
                                filtered.length > 0
                                    ? 'ready'
                                    : 'empty',

                            error: null,
                        })

                        return filtered

                    } catch (cause) {

                        if (!isCurrentRequest()) {
                            return []
                        }

                        if (
                            controller.signal.aborted &&
                            !timedOut
                        ) {
                            return []
                        }

                        publish({
                            tracks: [],
                            status: 'error',

                            error: timedOut
                                ? 'Related tracks request timed out.'
                                : cause instanceof Error
                                    ? cause.message
                                    : 'Unable to load related tracks.',
                        })

                        return []

                    } finally {

                        window.clearTimeout(
                            timeout
                        )

                        if (
                            requestRef.current
                                ?.controller === controller
                        ) {
                            requestRef.current = null
                        }
                    }

                })


            requestRef.current = {
                key: context.key,
                controller,
                promise,
            }

            return promise

        },
        [publish]
    )


    /* =========================================
       PREFETCH RELATED TRACKS
    ========================================= */

    useEffect(() => {

        if (
            !autoplayEnabled ||
            !playerState.track ||
            upcomingTracks.length > 0
        ) {
            return
        }

        if (
            playerState.status !== 'playing'
        ) {
            return
        }

        if (playerState.duration <= 0) {
            return
        }

        const remaining =
            playerState.duration -
            playerState.currentTime

        if (
            remaining >= 0 &&
            remaining <= PREFETCH_THRESHOLD
        ) {

            void loadRelatedTracks()
        }

    }, [
        autoplayEnabled,
        playerState.track,
        playerState.status,
        playerState.duration,
        playerState.currentTime,
        upcomingTracks.length,
        contextKey,
        loadRelatedTracks,
    ])


    /* =========================================
       GET NEXT AUTOPLAY CANDIDATE
    ========================================= */

    const getNextTrack = useCallback(
        async (
            expectedRequestId: number
        ): Promise<Track | null> => {

            const context =
                contextRef.current

            if (
                !context.enabled ||
                context.upcomingTracks.length > 0 ||
                context.player.requestId !==
                expectedRequestId
            ) {
                return null
            }

            const key = context.key

            const generationBefore =
                generationRef.current

            const candidates =
                await loadRelatedTracks()

            const latest =
                contextRef.current

            // A new fetch may increment the generation
            // once. A changed context must not be used.

            if (
                latest.key !== key ||
                !latest.enabled ||
                latest.upcomingTracks.length > 0 ||
                latest.player.requestId !==
                expectedRequestId ||
                generationRef.current >
                generationBefore + 1
            ) {
                return null
            }

            if (
                stateRef.current.status !== 'ready'
            ) {
                return null
            }

            const valid =
                filterRelatedTracks(
                    candidates,
                    latest.player.track,
                    latest.upcomingTracks,
                    recentTracks.current
                )

            return valid[0] ?? null

        },
        [loadRelatedTracks]
    )


    /* =========================================
       VALIDATE AUTOPLAY CANDIDATE
    ========================================= */

    const isCandidateCurrent = useCallback(
        (
            candidate: Track,
            expectedRequestId: number
        ): boolean => {

            const context =
                contextRef.current

            if (
                !context.enabled ||

                context.player.requestId !==
                expectedRequestId ||

                context.upcomingTracks.length > 0 ||

                stateRef.current.status !== 'ready'
            ) {
                return false
            }

            const valid =
                filterRelatedTracks(
                    stateRef.current.tracks,

                    context.player.track,

                    context.upcomingTracks,

                    recentTracks.current
                )

            return valid.some(
                track =>
                    trackKey(track) ===
                    trackKey(candidate)
            )

        },
        []
    )

    /* =========================================
       AUTOPLAY SETTING
    ========================================= */

    const setAutoplayEnabled = useCallback(
        (value: boolean) => {

            if (
                value ===
                contextRef.current.enabled
            ) {
                return
            }

            cancelRequest()

            contextRef.current = {
                ...contextRef.current,
                enabled: value,
            }

            publish(initialState)

            setEnabled(value)

        },
        [
            cancelRequest,
            publish,
            setEnabled,
        ]
    )


    /* =========================================
       EXPLICIT RETRY
    ========================================= */

    const retry = useCallback(
        async (): Promise<Track[]> => {

            cancelRequest()

            publish(initialState)

            return loadRelatedTracks()

        },
        [
            cancelRequest,
            publish,
            loadRelatedTracks,
        ]
    )


    /* =========================================
       CLEANUP
    ========================================= */

    useEffect(() => {

        return () => {

            cancelRequest()

            stateRef.current = initialState
        }

    }, [cancelRequest])


    /* =========================================
       PUBLIC API
    ========================================= */

    return {

        enabled: autoplayEnabled,

        tracks: state.tracks,

        status: state.status,

        error: state.error,

        setEnabled: setAutoplayEnabled,

        loadRelatedTracks,

        getNextTrack,

        isCandidateCurrent,

        cancelRequest,

        retry,
    }
}
