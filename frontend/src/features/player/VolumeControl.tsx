import {
    useEffect,
    useId,
    useRef,
    useState,
    type CSSProperties,
} from 'react'

import { Icon } from '../../components/Icon'

import './volume-control.css'

interface VolumeControlProps {
    volume: number
    onVolumeChange: (volume: number) => void
}

export function VolumeControl({
    volume,
    onVolumeChange,
}: VolumeControlProps) {

    const [open, setOpen] = useState(false)

    const containerRef = useRef<HTMLDivElement>(null)

    const buttonRef = useRef<HTMLButtonElement>(null)

    const closeTimer = useRef<number | null>(null)

    const sliderId = useId()

    const previousVolume = useRef(
        volume > 0 ? volume : 70
    )


    /* =========================================
       REMEMBER PREVIOUS VOLUME
    ========================================= */

    useEffect(() => {
        if (volume > 0) {
            previousVolume.current = volume
        }
    }, [volume])


    /* =========================================
       POPUP CONTROL
    ========================================= */

    function cancelClose() {
        if (closeTimer.current !== null) {
            window.clearTimeout(closeTimer.current)
            closeTimer.current = null
        }
    }

    function showPopup() {
        cancelClose()
        setOpen(true)
    }

    function hidePopup() {
        cancelClose()

        closeTimer.current = window.setTimeout(() => {
            setOpen(false)
            closeTimer.current = null
        }, 180)
    }


    /* =========================================
       MUTE / UNMUTE
    ========================================= */

    function toggleMute() {
        if (volume > 0) {

            previousVolume.current = volume

            onVolumeChange(0)

        } else {

            onVolumeChange(
                previousVolume.current || 70
            )
        }
    }


    /* =========================================
       CLEANUP
    ========================================= */

    useEffect(() => {
        return () => {
            if (closeTimer.current !== null) {
                window.clearTimeout(closeTimer.current)
            }
        }
    }, [])


    /* =========================================
       OUTSIDE CLICK & ESCAPE
    ========================================= */

    useEffect(() => {
        if (!open) return

        function handleOutside(event: PointerEvent) {
            if (
                event.target instanceof Node &&
                !containerRef.current?.contains(event.target)
            ) {
                cancelClose()
                setOpen(false)
            }
        }

        function handleKey(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                cancelClose()
                setOpen(false)
                buttonRef.current?.focus()
            }
        }

        document.addEventListener(
            'pointerdown',
            handleOutside
        )

        document.addEventListener(
            'keydown',
            handleKey
        )

        return () => {
            document.removeEventListener(
                'pointerdown',
                handleOutside
            )

            document.removeEventListener(
                'keydown',
                handleKey
            )
        }
    }, [open])


    /* =========================================
       VOLUME UI
    ========================================= */

    return (
        <div
            ref={containerRef}
            className="muse-volume"

            onPointerEnter={event => {
                if (event.pointerType === 'mouse') {
                    showPopup()
                }
            }}

            onPointerLeave={event => {
                if (event.pointerType === 'mouse') {
                    hidePopup()
                }
            }}

            onBlur={event => {
                if (
                    !event.currentTarget.contains(
                        event.relatedTarget
                    ) &&
                    !event.currentTarget.matches(':hover')
                ) {
                    hidePopup()
                }
            }}
        >

            {/* VOLUME BUTTON */}

            <button
                ref={buttonRef}

                type="button"

                className={
                    `mini-control muse-volume-button ${open ? 'is-active' : ''
                    }`
                }

                onClick={() => {
                    showPopup()
                    toggleMute()
                }}

                aria-label={
                    volume === 0
                        ? 'Unmute'
                        : 'Mute'
                }

                aria-expanded={open}

                aria-controls={
                    open ? sliderId : undefined
                }
            >

                {volume === 0 ? (

                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M11 5 6 9H3v6h3l5 4V5Z" />

                        <path d="m16 9 6 6m0-6-6 6" />

                    </svg>

                ) : (

                    <Icon
                        name="volume"
                        size={20}
                    />

                )}

            </button>


            {/* VERTICAL VOLUME POPUP */}

            {open && (

                <div
                    className="muse-volume-popup"
                    onPointerEnter={cancelClose}
                >

                    <div className="muse-volume-track">

                        <div
                            className="muse-volume-line"

                            aria-hidden="true"

                            style={{
                                '--volume-level': `${volume}%`,
                            } as CSSProperties}
                        />

                        <input
                            id={sliderId}

                            className="muse-volume-input"

                            type="range"

                            min={0}
                            max={100}
                            step={1}

                            value={volume}

                            aria-label="Volume"

                            aria-orientation="vertical"

                            aria-valuetext={`${volume}%`}

                            onPointerDown={event => {

                                cancelClose()

                                event.currentTarget.setPointerCapture(
                                    event.pointerId
                                )
                            }}

                            onLostPointerCapture={event => {
                                if (
                                    event.pointerType === 'mouse' &&
                                    !containerRef.current?.matches(':hover')
                                ) {
                                    hidePopup()
                                }
                            }}

                            onChange={event => {
                                onVolumeChange(
                                    Number(
                                        event.currentTarget.value
                                    )
                                )
                            }}
                        />

                    </div>

                </div>

            )}

        </div>
    )
}