import { useEffect, useRef } from 'react'

import { useStored } from './useStored'

import type { Track } from '../lib/api'
import type { PlayerState } from '../types/player'

const MAX_RECENT_TRACKS = 5

export function useRecentlyPlayed({
    track,
    status,
    requestId,
}: PlayerState) {

    const [history, setHistory] = useStored<Track[]>(
        'musicmind.recently-played.v1',
        []
    )

    const recorded = useRef<number | null>(null)

    // Trim existing listening history
    useEffect(() => {

        setHistory(previous => {

            if (!Array.isArray(previous)) {
                return []
            }

            if (previous.length <= MAX_RECENT_TRACKS) {
                return previous
            }

            return previous.slice(0, MAX_RECENT_TRACKS)
        })

    }, [setHistory])

    // Record confirmed playback
    useEffect(() => {

        if (
            status !== 'playing' ||
            !track ||
            recorded.current === requestId
        ) {
            return
        }

        recorded.current = requestId

        setHistory(previous => [

            track,

            ...(Array.isArray(previous) ? previous : [])
                .filter(item =>
                    item?.ref &&
                    (
                        item.ref.provider !== track.ref.provider ||
                        item.ref.track_id !== track.ref.track_id
                    )
                ),

        ].slice(0, MAX_RECENT_TRACKS))

    }, [
        track,
        status,
        requestId,
        setHistory,
    ])

    return Array.isArray(history)
        ? history.filter(item =>
            item?.ref &&
            typeof item.title === 'string' &&
            Array.isArray(item.artists)
        ).slice(0, MAX_RECENT_TRACKS)
        : []
}