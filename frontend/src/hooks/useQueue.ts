import { useState } from 'react'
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

    const { tracks, currentIndex } = state

    const currentTrack =
        tracks[currentIndex] ?? null

    const upcomingTracks =
        tracks.slice(currentIndex + 1)

    const canPrevious = currentIndex > 0

    const canNext =
        currentIndex < tracks.length - 1

    // Start a playback list from search results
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

        setState({
            tracks: uniqueTracks,
            currentIndex: index,
        })

        return uniqueTracks[index]
    }

    // Select a track
    function selectTrack(index: number): Track | null {
        const track = tracks[index]

        if (!track) return null

        setState(previous => ({
            ...previous,
            currentIndex: index,
        }))

        return track
    }

    // Previous track
    function previous(): Track | null {
        if (!canPrevious) return null

        return selectTrack(currentIndex - 1)
    }

    // Next track
    function next(): Track | null {
        if (!canNext) return null

        return selectTrack(currentIndex + 1)
    }

    // Add to end of queue
    function addToQueue(track: Track) {
        setState(previous => ({
            ...previous,
            tracks: [
                ...previous.tracks,
                track,
            ],
        }))
    }

    // Insert immediately after current track
    function playNext(track: Track) {
        setState(previous => {
            const updated = [...previous.tracks]

            updated.splice(
                previous.currentIndex + 1,
                0,
                track
            )

            return {
                ...previous,
                tracks: updated,
            }
        })
    }

    // Remove upcoming track
    function removeTrack(index: number) {
        setState(previous => {
            if (
                index <= previous.currentIndex ||
                index >= previous.tracks.length
            ) {
                return previous
            }

            return {
                ...previous,
                tracks: previous.tracks.filter(
                    (_, i) => i !== index
                ),
            }
        })
    }

    // Reorder upcoming tracks
    function moveTrack(
        fromIndex: number,
        toIndex: number
    ) {
        setState(previous => {
            if (
                fromIndex <= previous.currentIndex ||
                toIndex <= previous.currentIndex ||
                fromIndex >= previous.tracks.length ||
                toIndex >= previous.tracks.length
            ) {
                return previous
            }

            const updated = [...previous.tracks]

            const [track] = updated.splice(
                fromIndex,
                1
            )

            updated.splice(
                toIndex,
                0,
                track
            )

            return {
                ...previous,
                tracks: updated,
            }
        })
    }

    // Clear upcoming tracks only
    function clearQueue() {
        setState(previous => ({
            ...previous,
            tracks: previous.tracks.slice(
                0,
                previous.currentIndex + 1
            ),
        }))
    }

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
    }
}