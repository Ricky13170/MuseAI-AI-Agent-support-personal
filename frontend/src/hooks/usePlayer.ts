import { useEffect, useRef, useState } from 'react'
import { getTrackPlayback, type Track } from '../lib/api'
import { checkPlayback } from '../lib/playback'
import {
    initialPlayerState,
    type PlayerState,
    type PlayerStatus,
} from '../types/player'

export function usePlayer() {
    const [state, setState] = useState<PlayerState>(
        initialPlayerState
    )

    const request = useRef<AbortController | null>(null)
    const requestId = useRef(0)

    useEffect(() => {
        return () => {
            request.current?.abort()
            requestId.current += 1
        }
    }, [])

    async function playTrack(track: Track) {
        request.current?.abort()

        const id = ++requestId.current
        const controller = new AbortController()

        request.current = controller

        setState({
            track,
            playbackRef: null,
            status: 'resolving',
            error: null,
            requestId: id,
            currentTime: 0,
            duration: track.duration_seconds ?? 0,
        })

        try {
            if (track.ref.provider !== 'youtube_music') {
                throw new Error(
                    'Unsupported playback provider.'
                )
            }

            const resolved = await getTrackPlayback(
                track.ref.track_id,
                controller.signal
            )

            if (
                controller.signal.aborted ||
                id !== requestId.current
            ) {
                return
            }

            if (
                resolved.ref.provider !== track.ref.provider ||
                resolved.ref.track_id !== track.ref.track_id
            ) {
                throw new Error(
                    'Playback track identity mismatch.'
                )
            }

            const playback = checkPlayback(resolved)

            if (!playback.available) {
                throw new Error(playback.message)
            }

            setState({
                track: resolved,
                playbackRef: playback.playbackRef,
                status: 'loading',
                error: null,
                requestId: id,
                currentTime: 0,
                duration: resolved.duration_seconds ?? 0,
            })
        } catch (cause) {
            if (
                controller.signal.aborted ||
                id !== requestId.current
            ) {
                return
            }

            setState(previous => ({
                ...previous,
                status: 'error',
                error:
                    cause instanceof Error
                        ? cause.message
                        : 'Unable to load track.',
            }))
        } finally {
            if (request.current === controller) {
                request.current = null
            }
        }
    }

    function updateStatus(
        id: number,
        status: Exclude<PlayerStatus, 'error' | 'idle' | 'resolving'>
    ) {
        if (id !== requestId.current) return

        setState(previous => {
            if (
                previous.requestId !== id ||
                previous.status === 'error'
            ) {
                return previous
            }
            // US006 AC2 - Preserve autoplay blocked state
            // until actual playback is confirmed.

            if (
                previous.status === 'autoplay_blocked' &&
                (
                    status === 'ready' ||
                    status === 'paused' ||
                    status === 'buffering' ||
                    status === 'ended'
                )
            ) {
                return previous
            }

            return {
                ...previous,
                status,
                currentTime:
                    status === 'ended'
                        ? previous.duration
                        : previous.currentTime,
            }
        })
    }

    function handlePlayerError(
        id: number,
        message: string
    ) {
        if (id !== requestId.current) return

        setState(previous => ({
            ...previous,
            status: 'error',
            error: message,
        }))
    }

    function updateProgress(
        id: number,
        currentTime: number,
        duration: number
    ) {
        if (id !== requestId.current) return

        setState(previous => {
            if (previous.requestId !== id) {
                return previous
            }

            return {
                ...previous,
                currentTime:
                    Number.isFinite(currentTime) && currentTime >= 0
                        ? currentTime
                        : previous.currentTime,
                duration:
                    Number.isFinite(duration) && duration >= 0
                        ? duration
                        : previous.duration,
            }
        })
    }

    function resetProgress() {
        setState(previous => ({
            ...previous,
            currentTime: 0,
        }))
    }

    return {
        state,
        playTrack,
        updateStatus,
        handlePlayerError,
        updateProgress,
        resetProgress,

        // US006 - Validate the active playback request
        isCurrentRequest: (id: number) =>
            id === requestId.current,
    }
}