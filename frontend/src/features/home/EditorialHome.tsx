import { useEffect, useState, type ReactNode } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { searchCatalog, type Track } from '../../lib/api'
import './editorial-home.css'

const moods: { title: string; subtitle: string; query: string; icon: IconName }[] = [
    { title: 'Deep focus', subtitle: 'Get in the zone', query: 'lofi instrumental study focus', icon: 'wind' },
    { title: 'Slow mornings', subtitle: 'Take it easy', query: 'acoustic morning coffee music', icon: 'coffee' },
    { title: 'Feel good', subtitle: 'Find your energy', query: 'upbeat feel good pop music', icon: 'sun' },
    { title: 'After dark', subtitle: 'Unwind and reset', query: 'late night chill R&B music', icon: 'moon' },
]

// Session cache: only successful, nonempty provider results are retained.
const artworkCache = new Map<string, Track[]>()
const identity = (track: Track) => `${track.ref.provider}:${track.ref.track_id}`

function Artwork({ track }: { track?: Track }) {
    const [failed, setFailed] = useState(false)
    const url = track?.thumbnail_url
    useEffect(() => setFailed(false), [url])
    return <div className="ed-artwork">
        {url && !failed ? <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <Icon name="music" size={32} />}
    </div>
}

interface EditorialHomeProps {
    recentTracks: Track[]
    onPlay: (track: Track, tracks: Track[]) => void
    onDiscover: (query?: string) => void
    onAsk: (query?: string) => void
    children?: ReactNode
}

export function EditorialHome({ recentTracks, onPlay, onDiscover, onAsk, children }: EditorialHomeProps) {
    const [attempt, setAttempt] = useState(0)
    const [loading, setLoading] = useState(true)
    const [failedQueries, setFailedQueries] = useState<string[]>([])
    const [covers, setCovers] = useState<Record<string, Track[]>>({})
    useEffect(() => {
        const controller = new AbortController()
        setLoading(true)
        setFailedQueries([])
        const pending: Promise<void>[] = []
        for (const mood of moods) {
            const cached = artworkCache.get(mood.query)
            if (cached) {
                setCovers(previous => ({ ...previous, [mood.query]: cached }))
                continue
            }
            pending.push(searchCatalog(mood.query, controller.signal).then(tracks => {
                if (controller.signal.aborted) return
                const usable = tracks.filter(track => track.thumbnail_url).slice(0, 4)
                if (usable.length) artworkCache.set(mood.query, usable)
                setCovers(previous => ({ ...previous, [mood.query]: usable }))
            }).catch(() => {
                if (!controller.signal.aborted) setFailedQueries(previous => [...previous, mood.query])
            }))
        }
        void Promise.all(pending).then(() => { if (!controller.signal.aborted) setLoading(false) })
        return () => controller.abort()
    }, [attempt])

    const unique = new Map<string, Track>()
    for (const track of [...recentTracks, ...moods.flatMap(mood => covers[mood.query] ?? [])]) {
        if (track.thumbnail_url && !unique.has(identity(track))) unique.set(identity(track), track)
    }
    const collage = Array.from(unique.values()).slice(0, 8)

    return <div className="editorial-home">
        <section className="ed-hero" aria-labelledby="ed-home-title">
            <div className="ed-fade" aria-hidden="true">
                <div className="ed-collage">
                    {collage.map(track => <Artwork key={identity(track)} track={track} />)}
                    {Array.from({ length: Math.max(0, 8 - collage.length) }, (_, i) => <Artwork key={`placeholder-${i}`} />)}
                </div>
            </div>
            <div className="ed-hero-copy">
                <p className="ed-kicker">YOUR PERSONAL SOUNDTRACK</p>
                <h1 id="ed-home-title">Find your<br />sound.</h1>
                <p className="ed-description">A little closer to the music you love.</p>
                <div className="ed-actions">
                    <button type="button" className="ed-primary" onClick={() => onDiscover()}>Explore music <Icon name="arrow-right" size={18} /></button>
                    <button type="button" className="ed-secondary" onClick={() => onAsk()}>Ask Muse <Icon name="sparkles" size={17} /></button>
                </div>
            </div>
        </section>
        <section className="ed-section" aria-labelledby="ed-recent-title">
            <div className="ed-heading"><h2 id="ed-recent-title">Recently played</h2><span>{recentTracks.length ? `${recentTracks.length} tracks` : 'Your listening history'}</span></div>
            {recentTracks.length ? <div className="ed-recent-list">
                {recentTracks.map(track => <button type="button" className="ed-recent-card" key={identity(track)} onClick={() => onPlay(track, [track])} aria-label={`Play ${track.title} by ${track.artists.join(', ')}`} title={`${track.title} — ${track.artists.join(', ')}`}>
                    <div className="ed-recent-cover"><Artwork track={track} /><span className="ed-play"><Icon name="play" size={22} /></span></div>
                    <div className="ed-recent-info"><strong>{track.title}</strong><small>{track.artists.join(', ')}</small></div>
                </button>)}
            </div> : <div className="ed-empty"><Icon name="clock" size={22} /><p>Play a song to start your listening history.</p><button type="button" onClick={() => onDiscover()}>Discover music <Icon name="arrow-right" size={15} /></button></div>}
        </section>
        <section className="ed-section" aria-labelledby="ed-mood-title">
            <div className="ed-heading"><h2 id="ed-mood-title">Find your mood</h2><button type="button" onClick={() => onDiscover()}>Explore all <Icon name="arrow-right" size={16} /></button></div>
            <div className="ed-art-status" role="status">
                {loading ? 'Loading artwork…' : failedQueries.length > 0 ? <>Some artwork could not load. <button type="button" onClick={() => setAttempt(n => n + 1)}>Retry</button></> : null}
            </div>
            <div className="ed-mood-grid" aria-busy={loading}>
                {moods.map(mood => <button type="button" className="ed-mood" key={mood.query} onClick={() => onDiscover(mood.query)}>
                    <Artwork track={covers[mood.query]?.[0]} />
                    <div className="ed-mood-copy"><Icon name={mood.icon} size={20} /><strong>{mood.title}</strong><small>{mood.subtitle}</small></div>
                    <Icon className="ed-mood-arrow" name="arrow-up-right" size={18} />
                </button>)}
            </div>
        </section>
        {children && <div className="ed-legacy-home">{children}</div>}
    </div>
}
