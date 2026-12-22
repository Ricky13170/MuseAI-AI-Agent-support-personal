
import {
    useEffect,
    useState,
} from 'react'

import {
    getTrackLyrics,
    type Track,
} from '../lib/api'

import type {
    LyricsResponse,
    LyricsLoadingStatus,
} from '../types/lyrics'


interface LyricsState {

    key: string | null

    status: LyricsLoadingStatus

    data: LyricsResponse | null

    error: string | null
}


const initialState: LyricsState = {

    key: null,

    status: 'idle',

    data: null,

    error: null,
}


/* =========================================
   TEMPORARY SESSION CACHE
========================================= */

const lyricsCache = new Map<
    string,
    LyricsResponse
>()

const MAX_CACHE_SIZE = 20


function saveCache(
    key: string,
    data: LyricsResponse
) {

    lyricsCache.delete(key)

    lyricsCache.set(key, data)

    if (lyricsCache.size > MAX_CACHE_SIZE) {

        const oldest = lyricsCache
            .keys()
            .next()
            .value

        if (oldest !== undefined) {
            lyricsCache.delete(oldest)
        }
    }
}


/* =========================================
   LYRICS HOOK
========================================= */

export function useLyrics(
    track: Track | null,
    enabled: boolean
) {

    const [state, setState] =
        useState<LyricsState>(initialState)

    const [attempt, setAttempt] =
        useState(0)

    const trackId =
        track?.ref.track_id ?? null

    const provider =
        track?.ref.provider ?? null

    const key =
        provider && trackId
            ? `${provider}:${trackId}`
            : null


    useEffect(() => {

        if (!enabled || !key || !trackId) {
            return
        }

        if (provider !== 'youtube_music') {

            setState({

                key,

                status: 'success',

                data: {
                    track_id: trackId,
                    source: null,
                    status: 'unavailable',
                    lines: [],
                    plain_lyrics: null,
                },

                error: null,
            })

            return
        }


        /* CHECK CACHE */

        const cached = lyricsCache.get(key)

        if (cached) {

            setState({

                key,

                status: 'success',

                data: cached,

                error: null,
            })

            return
        }


        /* CREATE REQUEST */

        const controller = new AbortController()

        let active = true


        setState({

            key,

            status: 'loading',

            data: null,

            error: null,
        })


        void getTrackLyrics(
            trackId,
            controller.signal
        )
            .then(data => {

                if (
                    !active ||
                    controller.signal.aborted
                ) {
                    return
                }

                if (data.track_id !== trackId) {

                    throw new Error(
                        'Lyrics track identity mismatch.'
                    )
                }

                if (
                    data.status === 'synced' ||
                    data.status === 'plain'
                ) {
                    saveCache(key, data)
                }

                setState({

                    key,

                    status: 'success',

                    data,

                    error: null,
                })
            })

            .catch(error => {

                if (
                    !active ||
                    controller.signal.aborted
                ) {
                    return
                }

                setState({

                    key,

                    status: 'error',

                    data: null,

                    error:
                        error instanceof Error
                            ? error.message
                            : 'Unable to load lyrics.',
                })
            })


        /* CANCEL STALE REQUEST */

        return () => {

            active = false

            controller.abort()
        }

    }, [
        enabled,
        key,
        provider,
        trackId,
        attempt,
    ])


    function retry() {

        if (key) {
            lyricsCache.delete(key)
        }

        setAttempt(previous => previous + 1)
    }


    /* PREVENT OLD TRACK LYRICS FLASH */

    const visibleState: LyricsState =
        !enabled || !key
            ? initialState
            : state.key === key
                ? state
                : {
                    key,
                    status: 'loading',
                    data: null,
                    error: null,
                }


    return {

        ...visibleState,

        retry,
    }
}
