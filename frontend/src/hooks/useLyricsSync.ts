
import {
    useEffect,
    useRef,
    useState,
} from 'react'

import type { LyricsLine } from '../types/lyrics'


/* =========================================
   FIND ACTIVE LYRIC LINE
========================================= */

export function findActiveLine(
    lines: LyricsLine[],
    currentTime: number
): number {

    if (
        !lines.length ||
        !Number.isFinite(currentTime) ||
        currentTime < 0
    ) {
        return -1
    }

    let left = 0
    let right = lines.length - 1
    let active = -1

    while (left <= right) {

        const middle = Math.floor(
            (left + right) / 2
        )

        if (
            lines[middle].start_seconds <= currentTime
        ) {

            active = middle

            left = middle + 1

        } else {

            right = middle - 1
        }
    }

    if (active === -1) {
        return -1
    }

    const line = lines[active]

    if (
        line.end_seconds !== null &&
        currentTime >= line.end_seconds
    ) {
        return -1
    }

    return active
}


/* =========================================
   LYRICS SYNC HOOK
========================================= */

export function useLyricsSync(
    lines: LyricsLine[],
    currentTime: number,
    enabled: boolean,
    trackKey: string | null
) {

    const containerRef =
        useRef<HTMLDivElement>(null)

    const lineRefs = useRef<
        Map<number, HTMLElement>
    >(new Map())

    const manualTimer = useRef<
        ReturnType<typeof setTimeout> | null
    >(null)

    const [manualScroll, setManualScroll] =
        useState(false)


    const activeIndex = enabled
        ? findActiveLine(lines, currentTime)
        : -1


    /* RESET WHEN TRACK CHANGES */

    useEffect(() => {

        setManualScroll(false)

        if (manualTimer.current !== null) {

            clearTimeout(manualTimer.current)

            manualTimer.current = null
        }

        if (containerRef.current) {

            containerRef.current.scrollTop = 0
        }

        return () => {

            if (manualTimer.current !== null) {

                clearTimeout(manualTimer.current)

                manualTimer.current = null
            }
        }

    }, [trackKey, enabled])


    /* AUTO SCROLL TO ACTIVE LINE */

    useEffect(() => {

        if (
            !enabled ||
            manualScroll ||
            activeIndex === -1
        ) {
            return
        }

        const container = containerRef.current

        const element =
            lineRefs.current.get(activeIndex)

        if (!container || !element) {
            return
        }

        const containerRect =
            container.getBoundingClientRect()

        const elementRect =
            element.getBoundingClientRect()

        const target =
            container.scrollTop +
            elementRect.top -
            containerRect.top -
            container.clientHeight / 2 +
            elementRect.height / 2

        const reduceMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches

        container.scrollTo({

            top: Math.max(0, target),

            behavior: reduceMotion
                ? 'instant'
                : 'smooth',
        })

    }, [
        activeIndex,
        enabled,
        manualScroll,
        trackKey,
        lines,
    ])


    /* MANUAL SCROLL */

    function pauseAutoScroll() {

        setManualScroll(true)

        if (manualTimer.current !== null) {

            clearTimeout(manualTimer.current)
        }

        manualTimer.current = setTimeout(() => {

            setManualScroll(false)

            manualTimer.current = null

        }, 4000)
    }


    /* RESUME IMMEDIATELY */

    function resumeAutoScroll() {

        if (manualTimer.current !== null) {

            clearTimeout(manualTimer.current)

            manualTimer.current = null
        }

        setManualScroll(false)
    }


    /* REGISTER LYRIC ELEMENT */

    function registerLine(
        index: number,
        element: HTMLElement | null
    ) {

        if (element) {

            lineRefs.current.set(index, element)

        } else {

            lineRefs.current.delete(index)
        }
    }


    return {

        activeIndex,

        containerRef,

        registerLine,

        manualScroll,

        pauseAutoScroll,

        resumeAutoScroll,
    }
}
