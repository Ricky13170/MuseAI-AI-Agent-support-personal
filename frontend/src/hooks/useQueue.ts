
import { useRef, useState } from 'react'
import type { Track } from '../lib/api'


interface QueueState {
    tracks: Track[]
    currentIndex: number
}


function sameTrack(a: Track, b: Track): boolean {
    return (
        a.ref.provider === b.ref.provider &&
        a.ref.track_id === b.ref.track_id
    )
}


export function useQueue() {

    const [state, setState] = useState<QueueState>({
        tracks: [],
        currentIndex: -1,
    })

    const stateRef = useRef<QueueState>(state)


    /* =========================================
       ATOMIC QUEUE STATE
    ========================================= */

    function commit(next: QueueState) {

        stateRef.current = next

        setState(next)
    }


    const { tracks, currentIndex } = state

    const currentTrack =
        tracks[currentIndex] ?? null

    const upcomingTracks =
        tracks.slice(currentIndex + 1)

    const canPrevious =
        currentIndex > 0

    const canNext =
        currentIndex < tracks.length - 1


    /* =========================================
       START PLAYBACK QUEUE
    ========================================= */

    function startQueue(
        selectedTrack: Track,
        sourceTracks: Track[]
    ): Track {

        const uniqueTracks: Track[] = []

        for (const track of sourceTracks) {

            if (
                !uniqueTracks.some(
                    item => sameTrack(item, track)
                )
            ) {
                uniqueTracks.push(track)
            }
        }

        let index = uniqueTracks.findIndex(
            track => sameTrack(track, selectedTrack)
        )

        if (index < 0) {

            uniqueTracks.unshift(selectedTrack)

            index = 0
        }

        commit({
            tracks: uniqueTracks,
            currentIndex: index,
        })

        return uniqueTracks[index]
    }


    /* =========================================
       SELECT TRACK
    ========================================= */

    function selectTrack(
        index: number
    ): Track | null {

        const current = stateRef.current

        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= current.tracks.length
        ) {
            return null
        }

        const track = current.tracks[index]

        commit({
            ...current,
            currentIndex: index,
        })

        return track
    }


    /* =========================================
       PREVIOUS / NEXT
    ========================================= */

    function previous(): Track | null {

        const current = stateRef.current

        if (current.currentIndex <= 0) {
            return null
        }

        return selectTrack(
            current.currentIndex - 1
        )
    }


    function next(): Track | null {

        const current = stateRef.current

        if (
            current.currentIndex >=
            current.tracks.length - 1
        ) {
            return null
        }

        return selectTrack(
            current.currentIndex + 1
        )
    }


    /* =========================================
       ADD TO MANUAL QUEUE
    ========================================= */

    function addToQueue(track: Track) {

        const current = stateRef.current

        commit({
            ...current,
            tracks: [
                ...current.tracks,
                track,
            ],
        })
    }


    /* =========================================
       PLAY NEXT
    ========================================= */

    function playNext(track: Track) {

        const current = stateRef.current

        const updated = [
            ...current.tracks,
        ]

        updated.splice(
            current.currentIndex + 1,
            0,
            track
        )

        commit({
            ...current,
            tracks: updated,
        })
    }


    /* =========================================
       REMOVE UPCOMING TRACK
    ========================================= */

    function removeTrack(index: number) {

        const current = stateRef.current

        if (
            !Number.isInteger(index) ||
            index <= current.currentIndex ||
            index >= current.tracks.length
        ) {
            return
        }

        commit({
            ...current,

            tracks: current.tracks.filter(
                (_, i) => i !== index
            ),
        })
    }


    /* =========================================
       REORDER UPCOMING TRACKS
    ========================================= */

    function moveTrack(
        fromIndex: number,
        toIndex: number
    ) {

        const current = stateRef.current

        if (
            !Number.isInteger(fromIndex) ||
            !Number.isInteger(toIndex) ||

            fromIndex <= current.currentIndex ||
            toIndex <= current.currentIndex ||

            fromIndex >= current.tracks.length ||
            toIndex >= current.tracks.length
        ) {
            return
        }

        const updated = [
            ...current.tracks,
        ]

        const [track] = updated.splice(
            fromIndex,
            1
        )

        updated.splice(
            toIndex,
            0,
            track
        )

        commit({
            ...current,
            tracks: updated,
        })
    }


    /* =========================================
       CLEAR UPCOMING TRACKS
    ========================================= */

    function clearQueue() {

        const current = stateRef.current

        commit({
            ...current,

            tracks: current.tracks.slice(
                0,
                current.currentIndex + 1
            ),
        })
    }


    /* =========================================
       US006 - CHECK MANUAL QUEUE
    ========================================= */

    function hasUpcomingTracks(): boolean {

        const current = stateRef.current

        return (
            current.currentIndex <
            current.tracks.length - 1
        )
    }


    /* =========================================
       US006 - APPEND AND SELECT AUTOPLAY TRACK
    ========================================= */

    function appendAutoplayTrack(
        track: Track
    ): Track | null {

        const current = stateRef.current

        // Never override an upcoming manual track.

        if (hasUpcomingTracks()) {
            return null
        }

        if (current.currentIndex < 0) {
            return null
        }

        const activeTrack =
            current.tracks[current.currentIndex]

        // Prevent immediate repetition.

        if (
            activeTrack &&
            sameTrack(activeTrack, track)
        ) {
            return null
        }

        const updated = [
            ...current.tracks,
            track,
        ]

        commit({
            tracks: updated,

            currentIndex:
                updated.length - 1,
        })

        return track
    }


    /* =========================================
       PUBLIC API
    ========================================= */

    return {

        tracks,
        currentTrack,
        currentIndex,
        upcomingTracks,

        canPrevious,
        canNext,

        startQueue,
        selectTrack,

        previous,
        next,

        addToQueue,
        playNext,
        removeTrack,
        moveTrack,
        clearQueue,

        // US006

        hasUpcomingTracks,
        appendAutoplayTrack,
    }
}
