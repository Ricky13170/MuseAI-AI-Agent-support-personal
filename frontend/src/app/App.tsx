
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  Icon,
  type IconName,
} from '../components/Icon'

import { usePlayer } from '../hooks/usePlayer'
import { useQueue } from '../hooks/useQueue'
import { useStored } from '../hooks/useStored'
import { useAutoplay } from '../hooks/useAutoplay'

import {
  getHealth,
  sendAgentMessage,
  type Track,
} from '../lib/api'

import type {
  PlayerController,
  PlayerStatus,
} from '../types/player'

import type {
  Message,
  PlaylistLocal,
  PreferencesLocal,
  View,
} from '../types/ui'

import { Home } from '../features/home/HomePage'
import { Rail } from '../features/chat/AssistantRail'
import { Discover } from '../features/search/SearchPanel'
import { GlobalSearchResults } from '../features/search/GlobalSearchResults'
import { Assistant } from '../features/chat/ChatPanel'
import { Library } from '../features/playlists/PlaylistPanel'
import { Preferences } from '../features/preferences/PreferencesPanel'
import { Player } from '../features/player/PlayerPanel'
import { Queue } from '../features/queue/QueuePanel'
import { NowPlayingSidebar } from '../features/player/NowPlayingSidebar'



const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now() + Math.random())


const defaultPreferences: PreferencesLocal = {
  genres: [],
  moods: [],
  artists: [],
}


type GlobalSearchState = {
  query: string
  requestId: number
}


export function App() {

  /* =========================================
     PLAYER STATE
  ========================================= */

  const {
    state: playerState,
    playTrack,
    updateStatus,
    handlePlayerError,
    updateProgress,
    isCurrentRequest,
  } = usePlayer()

  const controllerRef =
    useRef<PlayerController | null>(null)

  const [storedVolume, setStoredVolume] =
    useStored<number>(
      'musicmind.volume.v1',
      70
    )

  const volume = Number.isFinite(storedVolume)
    ? Math.max(0, Math.min(100, storedVolume))
    : 70

  const volumeRef = useRef(volume)

  useEffect(() => {
    volumeRef.current = volume
  }, [volume])


  /* =========================================
     QUEUE STATE
  ========================================= */


  const playbackQueue = useQueue()

  const [queueOpen, setQueueOpen] =
    useState(false)


  /* =========================================
     US006 - AUTOPLAY ENGINE
  ========================================= */

  const autoplay = useAutoplay(
    playerState,
    playbackQueue.upcomingTracks
  )


  /* =========================================
     US006 - PLAYBACK TRANSITION GUARDS
  ========================================= */

  const playbackEpochRef = useRef(0)

  const pendingAdvanceRef =
    useRef<object | null>(null)

  const handledEndedRef =
    useRef<number | null>(null)

  const canAdvancePlayback =

    playerState.status !== 'resolving' &&
    playerState.status !== 'loading' &&

    (
      playbackQueue.canNext ||

      (
        autoplay.enabled &&
        playerState.track !== null
      )
    )



  /* =========================================
     APPLICATION STATE
  ========================================= */

  const [view, setView] =
    useState<View>('home')

  const [theme, setTheme] =
    useStored<'dark' | 'light'>(
      'musicmind.theme.v1',
      'dark',
    )

  const [playlists, setPlaylists] =
    useStored<PlaylistLocal[]>(
      'musicmind.playlists.v1',
      [],
    )

  const [prefs, setPrefs] =
    useStored<PreferencesLocal>(
      'musicmind.preferences.v1',
      defaultPreferences,
    )

  const [api, setApi] =
    useState<'checking' | 'online' | 'offline'>(
      'checking'
    )

  const [mobileMenu, setMobileMenu] =
    useState(false)

  const [searchQuery, setSearchQuery] =
    useState('')

  const [globalSearch, setGlobalSearch] =
    useState<GlobalSearchState | null>(null)

  const [draft, setDraft] =
    useState('')

  const [messages, setMessages] =
    useState<Message[]>([])

  const [chatBusy, setChatBusy] =
    useState(false)

  const [createTrigger, setCreateTrigger] =
    useState(0)

  const session = useRef(uid())

  const requestId = useRef(0)


  /* =========================================
     APPLICATION EFFECTS
  ========================================= */

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme',
      theme
    )
  }, [theme])


  useEffect(() => {

    getHealth()
      .then(() => setApi('online'))
      .catch(() => setApi('offline'))

  }, [])


  /* =========================================
     NAVIGATION
  ========================================= */

  const navigate = (nextView: View) => {

    setGlobalSearch(null)

    setView(nextView)

    setMobileMenu(false)

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }


  const discover = (query = '') => {

    setSearchQuery(query)

    navigate('discover')
  }


  const handleGlobalSearch = (
    rawQuery: string
  ) => {

    const query = rawQuery.trim()

    if (!query) return

    setGlobalSearch(previous => ({
      query,
      requestId:
        (previous?.requestId ?? 0) + 1,
    }))

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }


  const ask = (query = '') => {

    if (query) setDraft(query)

    navigate('assistant')
  }


  const create = () => {

    setCreateTrigger(
      previous => previous + 1
    )

    navigate('library')
  }


  /* =========================================
     PLAYLIST MANAGEMENT
  ========================================= */

  const addPlaylist = (name: string) =>
    setPlaylists(previous => [
      {
        id: uid(),
        name,
        tracks: [],
        updatedAt:
          new Date().toISOString(),
      },
      ...previous,
    ])


  const renamePlaylist = (
    id: string,
    name: string
  ) =>
    setPlaylists(previous =>
      previous.map(playlist =>
        playlist.id === id
          ? {
            ...playlist,
            name,
            updatedAt:
              new Date().toISOString(),
          }
          : playlist
      )
    )


  const deletePlaylist = (
    id: string
  ) =>
    setPlaylists(previous =>
      previous.filter(
        playlist => playlist.id !== id
      )
    )


  const clear = () => {

    setPlaylists([])

    setPrefs(defaultPreferences)
  }


  /* =========================================
     AI ASSISTANT
  ========================================= */

  async function send() {

    const text = draft.trim()

    if (!text || chatBusy) return

    const id = ++requestId.current

    setMessages(previous => [
      ...previous,
      {
        id: uid(),
        role: 'user',
        text,
      },
    ])

    setDraft('')

    setChatBusy(true)

    try {

      const result = await sendAgentMessage(
        text,
        session.current
      )

      const response =
        typeof result === 'object' &&
          result !== null
          ? result as Record<string, unknown>
          : {}

      const reply = [
        response.message,
        response.reply,
        response.response,
      ].find(
        value => typeof value === 'string'
      )

      if (typeof reply !== 'string') {
        throw new Error(
          'Unexpected Agent response.'
        )
      }

      if (id === requestId.current) {

        setMessages(previous => [
          ...previous,
          {
            id: uid(),
            role: 'assistant',
            text: reply,
          },
        ])
      }

    } catch (error) {

      if (id === requestId.current) {

        const message =
          error instanceof Error
            ? error.message
            : 'Agent unavailable.'

        setMessages(previous => [
          ...previous,
          {
            id: uid(),
            role: 'assistant',
            text:
              `${message} The AI Agent is not connected yet; ` +
              'your request was not processed.',
            error: true,
          },
        ])
      }

    } finally {

      if (id === requestId.current) {

        setChatBusy(false)
      }
    }
  }


  const resetChat = () => {

    requestId.current += 1

    session.current = uid()

    setMessages([])

    setDraft('')

    setChatBusy(false)
  }


  /* =========================================
     NAVIGATION LINKS
  ========================================= */

  const links: {
    name: string
    icon: IconName
    id: View
  }[] = [

      {
        name: 'Home',
        icon: 'home',
        id: 'home',
      },

      {
        name: 'Discover',
        icon: 'search',
        id: 'discover',
      },

      {
        name: 'AI Assistant',
        icon: 'sparkles',
        id: 'assistant',
      },

      {
        name: 'Your Library',
        icon: 'library',
        id: 'library',
      },

      {
        name: 'Preferences',
        icon: 'sliders',
        id: 'preferences',
      },

    ]


  const label: {
    [K in View]: string
  } = {
    home: 'Home',
    discover: 'Discover',
    assistant: 'AI Assistant',
    library: 'Your Library',
    preferences: 'Preferences',
  }


  /* =========================================
     NOW PLAYING LAYOUT
  ========================================= */

  const showNowPlaying =
    playerState.track !== null

  const showRail =
    !showNowPlaying &&
    !globalSearch &&
    (
      view === 'home' ||
      view === 'discover'
    )



  /* =========================================
     PLAYBACK AND QUEUE CONTROLLER
  ========================================= */


  // Execute playback for a selected track.

  function executePlayback(track: Track) {

    // Invalidate any unfinished transition.

    playbackEpochRef.current += 1

    pendingAdvanceRef.current = null

    autoplay.cancelRequest()

    controllerRef.current = null

    void playTrack(track)
  }


  // Start a new queue using search results.

  function handlePlayTrack(
    track: Track,
    tracks: Track[]
  ) {

    const selected =
      playbackQueue.startQueue(
        track,
        tracks
      )

    executePlayback(selected)
  }


  // Add track to the end of queue.

  function handleAddToQueue(
    track: Track
  ) {

    playbackQueue.addToQueue(track)
  }


  // Add track after current track.

  function handlePlayNext(
    track: Track
  ) {

    playbackQueue.playNext(track)
  }


  // Play a selected queue item.

  function playQueueTrack(
    index: number
  ) {

    const track =
      playbackQueue.selectTrack(index)

    if (track) {

      executePlayback(track)
    }
  }


  /* =========================================
     PLAY / PAUSE / REPLAY
  ========================================= */

  function togglePlayback() {

    // Replay creates a new playback generation.

    if (
      playerState.status === 'ended' &&
      playerState.track
    ) {

      if (
        !isCurrentRequest(
          playerState.requestId
        )
      ) {
        return
      }

      executePlayback(
        playerState.track
      )

      return
    }

    const controller =
      controllerRef.current

    if (!controller) return

    if (
      playerState.status === 'playing' ||
      playerState.status === 'buffering'
    ) {

      controller.pauseVideo()

    } else if (
      playerState.status === 'paused' ||
      playerState.status === 'ready'
    ) {

      controller.playVideo()
    }
  }


  /* =========================================
     PREVIOUS TRACK
  ========================================= */

  function playPrevious() {

    const track =
      playbackQueue.previous()

    if (track) {

      executePlayback(track)
    }
  }


  /* =========================================
     US006 - CONTINUOUS PLAYBACK
  ========================================= */

  async function advancePlayback(
    expectedRequestId: number
  ): Promise<void> {

    // Prevent stale playback events.

    if (
      playerState.track &&

      !isCurrentRequest(
        expectedRequestId
      )
    ) {
      return
    }


    // Avoid accidental skips while loading.

    if (
      playerState.status === 'resolving' ||
      playerState.status === 'loading'
    ) {
      return
    }


    // Prevent concurrent Next / ENDED operations.

    if (pendingAdvanceRef.current) {
      return
    }

    const transition = {}

    pendingAdvanceRef.current =
      transition

    const epoch =
      playbackEpochRef.current


    try {

      /* =====================================
         STEP 1 - MANUAL QUEUE FIRST
      ===================================== */

      const manualTrack =
        playbackQueue.next()

      if (manualTrack) {

        executePlayback(manualTrack)

        return
      }


      /* =====================================
         STEP 2 - AUTOPLAY AVAILABILITY
      ===================================== */

      if (
        !autoplay.enabled ||
        !playerState.track
      ) {
        return
      }


      /* =====================================
         STEP 3 - GET RELATED TRACK
      ===================================== */

      const candidate =
        await autoplay.getNextTrack(
          expectedRequestId
        )


      /* =====================================
         STEP 4 - REJECT STALE TRANSITIONS
      ===================================== */

      if (
        pendingAdvanceRef.current !== transition ||

        playbackEpochRef.current !== epoch ||

        !isCurrentRequest(
          expectedRequestId
        )
      ) {
        return
      }


      /* =====================================
         STEP 5 - RECHECK MANUAL QUEUE

         The user may have added tracks
         while the related request was running.
      ===================================== */

      const latestManualTrack =
        playbackQueue.next()

      if (latestManualTrack) {

        executePlayback(
          latestManualTrack
        )

        return
      }


      /* =====================================
         STEP 6 - VALIDATE RELATED CANDIDATE
      ===================================== */

      if (!candidate) {
        return
      }

      if (
        !autoplay.isCandidateCurrent(
          candidate,
          expectedRequestId
        )
      ) {
        return
      }


      /* =====================================
         STEP 7 - ATOMIC APPEND AND SELECT
      ===================================== */

      const selected =
        playbackQueue.appendAutoplayTrack(
          candidate
        )

      if (!selected) {
        return
      }


      /* =====================================
         STEP 8 - EXECUTE VERIFIED PLAYBACK
      ===================================== */

      executePlayback(selected)

    } finally {

      if (
        pendingAdvanceRef.current ===
        transition
      ) {

        pendingAdvanceRef.current = null
      }
    }
  }


  /* =========================================
     NEXT TRACK BUTTON
  ========================================= */

  function playNext() {

    // Consume the ended event if Next
    // was clicked before the effect ran.

    if (playerState.status === 'ended') {

      handledEndedRef.current =
        playerState.requestId
    }

    void advancePlayback(
      playerState.requestId
    )
  }


  /* =========================================
     US006 - AUTOMATIC TRACK END HANDLER
  ========================================= */

  useEffect(() => {

    if (
      playerState.status !== 'ended' ||
      !playerState.track
    ) {
      return
    }

    const id = playerState.requestId

    if (
      !isCurrentRequest(id) ||

      handledEndedRef.current === id
    ) {
      return
    }

    // Each playback request can automatically
    // advance at most once.

    handledEndedRef.current = id

    void advancePlayback(id)

  })


  /* =========================================
     US006 - TRANSITION CLEANUP
  ========================================= */

  useEffect(() => {

    return () => {

      playbackEpochRef.current += 1

      pendingAdvanceRef.current = null
    }

  }, [])


  /* =========================================
     VOLUME CONTROL
  ========================================= */

  function changeVolume(value: number) {

    if (!Number.isFinite(value)) return

    const nextVolume = Math.max(
      0,
      Math.min(100, Math.round(value))
    )

    volumeRef.current = nextVolume

    setStoredVolume(nextVolume)

    controllerRef.current?.setVolume(
      nextVolume
    )
  }


  /* APPLY VOLUME WHEN PLAYER IS READY */

  function handlePlaybackStatus(
    id: number,
    status: Exclude<
      PlayerStatus,
      'error' | 'idle' | 'resolving'
    >
  ) {

    if (id !== playerState.requestId) return

    if (status === 'ready') {
      controllerRef.current?.setVolume(
        volumeRef.current
      )
    }

    updateStatus(id, status)
  }

  // Seek playback position.

  function seekPlayback(
    seconds: number
  ) {
    const controller =
      controllerRef.current

    if (
      !controller ||
      !Number.isFinite(seconds)
    ) {
      return
    }

    const duration =
      playerState.duration > 0
        ? playerState.duration
        : playerState.track?.duration_seconds ?? 0

    if (duration <= 0) return

    const position = Math.max(
      0,
      Math.min(seconds, duration)
    )

    controller.seekTo(position, true)

    updateProgress(
      playerState.requestId,
      position,
      duration
    )
  }


  /* =========================================
     APPLICATION UI
  ========================================= */

  return (
    <div className="app-shell">

      {mobileMenu && (
        <button
          className="mobile-scrim"
          onClick={() =>
            setMobileMenu(false)
          }
          aria-label="Close navigation"
        />
      )}


      {/* LEFT SIDEBAR */}

      <aside
        className={`sidebar ${mobileMenu ? 'open' : ''
          }`}
      >

        <div className="brand-row">

          <button
            className="brand"
            onClick={() =>
              navigate('home')
            }
          >

            <img
              className="brand-icon-image"
              src="/muse-icon.png"
              alt=""
            />

            <img
              className="brand-wordmark-image"
              src="/muse-wordmark.png"
              alt="Muse — Your AI Music Space"
            />

          </button>

          <button
            className="icon-btn mobile-close"
            onClick={() =>
              setMobileMenu(false)
            }
            aria-label="Close menu"
          >
            <Icon name="x" />
          </button>

        </div>


        {/* MAIN NAVIGATION */}

        <nav aria-label="Main navigation">

          <div className="nav-title">
            MENU
          </div>

          {links.slice(0, 3).map(link => (
            <button
              key={link.id}
              className={`nav-item ${!globalSearch &&
                view === link.id
                ? 'active'
                : ''
                }`}
              onClick={() =>
                navigate(link.id)
              }
              aria-current={
                !globalSearch &&
                  view === link.id
                  ? 'page'
                  : undefined
              }
            >

              <Icon
                name={link.icon}
                size={20}
              />

              {link.name}

              {link.id === 'assistant' && (
                <small className="ai-pill">
                  AI
                </small>
              )}

            </button>
          ))}


          <div className="nav-title extra">
            YOUR MUSIC
          </div>

          {links.slice(3).map(link => (
            <button
              key={link.id}
              className={`nav-item ${!globalSearch &&
                view === link.id
                ? 'active'
                : ''
                }`}
              onClick={() =>
                navigate(link.id)
              }
              aria-current={
                !globalSearch &&
                  view === link.id
                  ? 'page'
                  : undefined
              }
            >

              <Icon
                name={link.icon}
                size={20}
              />

              {link.name}

              {link.id === 'library' &&
                playlists.length > 0 && (
                  <small className="num-pill">
                    {playlists.length}
                  </small>
                )}

            </button>
          ))}

        </nav>


        <div className="side-spacer" />


        {/* ASSISTANT PROMOTION */}

        <div className="side-promo">

          <span className="side-promo-icon">

            <Icon
              name="sparkles"
              size={21}
            />

          </span>

          <strong>
            Meet your music copilot.
          </strong>

          <p>
            Tell Muse what you're in the mood for.
          </p>

          <button onClick={() => ask()}>

            Open assistant

            <Icon
              name="arrow-up-right"
              size={16}
            />

          </button>

        </div>


        {/* BACKEND STATUS */}

        <div className="side-status">

          <span
            className={`status-dot ${api === 'online'
              ? 'green'
              : 'amber'
              }`}
          />

          {api === 'online'
            ? 'API online · features in progress'
            : api === 'checking'
              ? 'Checking backend...'
              : 'Frontend preview mode'}

        </div>

      </aside>


      {/* WORKSPACE */}

      <div className="workspace">

        {/* TOPBAR */}

        <header className="topbar">

          <div className="topbar-location">

            <button
              className="icon-btn menu-btn"
              onClick={() =>
                setMobileMenu(true)
              }
              aria-label="Open navigation"
            >

              <Icon
                name="menu"
                size={21}
              />

            </button>

            <span>Muse</span>

            <Icon
              name="chevron-right"
              size={14}
            />

            <strong>
              {globalSearch
                ? 'Search results'
                : label[view]}
            </strong>

          </div>


          <div className="topbar-actions">

            {/* GLOBAL SEARCH */}

            <form
              className="top-search"
              role="search"
              onSubmit={event => {

                event.preventDefault()

                const input =
                  event.currentTarget.elements.namedItem(
                    'top-query'
                  ) as HTMLInputElement | null

                if (!input) return

                const query =
                  input.value.trim()

                if (!query) return

                handleGlobalSearch(query)

                input.value = ''
              }}
            >

              <Icon
                name="search"
                size={18}
              />

              <input
                name="top-query"
                aria-label="Quick music search"
                placeholder="Search music, artists..."
              />

              <span aria-hidden="true">
                ↵
              </span>

            </form>


            <span className="top-status">

              <i
                className={`status-dot ${api === 'online'
                  ? 'green'
                  : 'amber'
                  }`}
              />

              {api === 'online'
                ? 'API online'
                : 'Preview'}

            </span>


            {/* THEME SWITCH */}

            <button
              className="icon-btn"
              onClick={() =>
                setTheme(previous =>
                  previous === 'dark'
                    ? 'light'
                    : 'dark'
                )
              }
              aria-label={`Switch to ${theme === 'dark'
                ? 'light'
                : 'dark'
                } theme`}
            >

              <Icon
                name={
                  theme === 'dark'
                    ? 'sun'
                    : 'moon'
                }
                size={21}
              />

            </button>

            <div
              className="avatar"
              title="Guest mode"
            >
              M
            </div>

          </div>

        </header>


        {/* MAIN CONTENT */}

        <div
          className={`workspace-body ${showNowPlaying
            ? 'with-now-playing'
            : showRail
              ? 'with-rail'
              : ''
            }`}
        >

          <main className="main-pane">

            {/* GLOBAL SEARCH */}

            {globalSearch && (
              <GlobalSearchResults
                key={
                  `global-${globalSearch.requestId}`
                }
                query={globalSearch.query}
                onPlay={handlePlayTrack}
                onAddToQueue={handleAddToQueue}
                onPlayNext={handlePlayNext}
              />
            )}


            {/* HOME */}

            {!globalSearch &&
              view === 'home' && (
                <Home
                  playlists={playlists}
                  onDiscover={discover}
                  onAsk={ask}
                  onLibrary={() =>
                    navigate('library')
                  }
                  onCreate={create}
                />
              )}


            {/* DISCOVER */}

            {!globalSearch &&
              view === 'discover' && (
                <Discover
                  key={searchQuery}
                  query={searchQuery}
                  onPlay={handlePlayTrack}
                  onAddToQueue={handleAddToQueue}
                  onPlayNext={handlePlayNext}
                />
              )}


            {/* AI ASSISTANT */}

            {!globalSearch &&
              view === 'assistant' && (
                <Assistant
                  messages={messages}
                  draft={draft}
                  setDraft={setDraft}
                  busy={chatBusy}
                  send={() => void send()}
                  onReset={resetChat}
                />
              )}


            {/* LIBRARY */}

            {!globalSearch &&
              view === 'library' && (
                <Library
                  playlists={playlists}
                  trigger={createTrigger}
                  onConsumeTrigger={() =>
                    setCreateTrigger(0)
                  }
                  onCreate={addPlaylist}
                  onRename={renamePlaylist}
                  onDelete={deletePlaylist}
                  onAsk={ask}
                />
              )}


            {/* PREFERENCES */}

            {!globalSearch &&
              view === 'preferences' && (
                <Preferences
                  prefs={prefs}
                  onSave={setPrefs}
                  onClear={clear}
                />
              )}

          </main>


          {/* ASSISTANT RAIL */}

          {showRail && (
            <Rail onAsk={ask} />
          )}


          {/* NOW PLAYING SIDEBAR */}

          {showNowPlaying && (
            <NowPlayingSidebar
              state={playerState}
              controllerRef={controllerRef}
              onStatusChange={handlePlaybackStatus}
              onError={handlePlayerError}
              onProgress={updateProgress}
            />
          )}

        </div>


        {/* MOBILE NAVIGATION */}

        <nav
          className="mobile-tabs"
          aria-label="Mobile navigation"
        >

          {links.slice(0, 4).map(link => (
            <button
              key={link.id}
              className={
                !globalSearch &&
                  view === link.id
                  ? 'active'
                  : ''
              }
              onClick={() =>
                navigate(link.id)
              }
            >

              <Icon
                name={link.icon}
                size={21}
              />

              {link.id === 'assistant'
                ? 'AI'
                : link.name.replace(
                  'Your ',
                  ''
                )}

            </button>
          ))}

        </nav>

      </div>


      {/* FLOATING MINI PLAYER */}

      {/* FLOATING MINI PLAYER */}

      {/* FLOATING MINI PLAYER */}

      <Player
        onQueue={() =>
          setQueueOpen(true)
        }
        state={playerState}
        onTogglePlayback={togglePlayback}
        onPrevious={playPrevious}
        onNext={playNext}
        onSeek={seekPlayback}
        canPrevious={playbackQueue.canPrevious}
        canNext={canAdvancePlayback}
        volume={volume}
        onVolumeChange={changeVolume}
      />



      {/* PLAY QUEUE */}

      {queueOpen && (
        <Queue
          onClose={() =>
            setQueueOpen(false)
          }

          state={playerState}

          upcomingTracks={
            playbackQueue.upcomingTracks
          }

          currentIndex={
            playbackQueue.currentIndex
          }

          onTogglePlayback={
            togglePlayback
          }

          onSelectTrack={
            playQueueTrack
          }

          onRemoveTrack={
            playbackQueue.removeTrack
          }

          onMoveTrack={
            playbackQueue.moveTrack
          }

          onClearQueue={
            playbackQueue.clearQueue
          }

          autoplayEnabled={
            autoplay.enabled
          }

          autoplayTracks={
            autoplay.tracks
          }

          autoplayStatus={
            autoplay.status
          }

          autoplayError={
            autoplay.error
          }

          onAutoplayChange={
            autoplay.setEnabled
          }

          onAutoplayRetry={() => {
            void autoplay.retry()
          }}
        />
      )}


    </div>
  )
}
