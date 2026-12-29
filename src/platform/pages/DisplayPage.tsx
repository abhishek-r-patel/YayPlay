import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, LogOut, Monitor, RefreshCw } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { FullscreenButton } from '../components/FullscreenButton'
import { SoundToggle } from '../components/SoundToggle'
import { ThemeControl } from '../components/ThemeControl'
import { Brand } from '../components/Brand'
import { HumanCheck } from '../components/lobby/HumanCheck'
import { PublicBoard } from '../components/PublicBoard'
import { useIdentity } from '../components/lobby/useIdentity'
import type { JoinResult } from '../lib/clientRoom'
import { joinDisplay } from '../lib/clientDisplay'
import { DisplaySession } from '../lib/displaySession'
import type { DisplayStatus } from '../lib/displaySession'
import { classifyServiceError } from '../lib/errors'
import { normalizeCode } from '../lib/roomCode'
import { playSound, readSoundEnabled, saveSoundEnabled } from '../lib/sound'
import { useWakeLock } from '../lib/useWakeLock'

function errorText(error: unknown): string {
  return classifyServiceError(error, 'Could not connect the dashboard.').message
}

export function DisplayPage() {
  const identity = useIdentity()
  const session = useRef<DisplaySession | null>(null)
  const mounted = useRef(false)
  const [code, setCode] = useState('')
  const [room, setRoom] = useState<JoinResult | null>(null)
  const [status, setStatus] = useState<DisplayStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(() => readSoundEnabled())
  const lastGameVersion = useRef<string | null>(null)

  useWakeLock(Boolean(room))

  useEffect(() => {
    const game = status?.state.game
    if (!game) {
      lastGameVersion.current = null
      return
    }
    const marker = `${game.gameId}:${game.version}:${game.phase}`
    if (lastGameVersion.current === null) {
      lastGameVersion.current = marker
      return
    }
    if (lastGameVersion.current === marker) return
    lastGameVersion.current = marker
    if (game.phase === 'finished') playSound('winFanfare', soundEnabled)
    else if (game.lastCardPlayerId) playSound('lastCardCall', soundEnabled)
    else if (game.topCard.kind === 'skip') playSound('actionSkip', soundEnabled)
    else if (game.topCard.kind === 'reverse') playSound('actionReverse', soundEnabled)
    else if (game.topCard.kind === 'draw2' || game.topCard.kind === 'wild4') playSound('actionDrawBig', soundEnabled)
    else playSound('cardPlay', soundEnabled)
  }, [status?.state.game, soundEnabled])

  const toggleSound = () => {
    setSoundEnabled((current) => {
      const next = !current
      saveSoundEnabled(next)
      return next
    })
  }

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const current = session.current
      session.current = null
      if (current) void current.disconnect().catch(() => console.error('Dashboard cleanup failed.'))
    }
  }, [])

  const connect = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    let active: DisplaySession | null = null
    try {
      const playerId = await identity.establish()
      const joined = await joinDisplay(code, playerId)
      if (!mounted.current) return
      active = new DisplaySession(joined, {
        onUpdate: (value) => { if (mounted.current) setStatus(value) },
        onError: (value) => { if (mounted.current) setError(value) },
      })
      session.current = active
      await active.connect()
      if (mounted.current) setRoom(joined)
    } catch (reason) {
      if (active) {
        try { await active.disconnect() } catch (cleanup) {
          console.error('Dashboard connection cleanup failed.', cleanup)
        }
        if (session.current === active) session.current = null
      }
      if (mounted.current) setError(errorText(reason))
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  const disconnect = async () => {
    if (!session.current || busy) return
    setBusy(true)
    const current = session.current
    session.current = null
    try {
      await current.disconnect()
      setRoom(null)
      setStatus(null)
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  return <main className="page display-page">
    <header className="masthead">
      <Brand />
      <div className="masthead-tools"><SoundToggle enabled={soundEnabled} onToggle={toggleSound} /><FullscreenButton /><ThemeControl /></div>
    </header>
    {error && <div className="notice" role="alert">
      <p>{error}</p><button type="button" className="button button-secondary" onClick={() => setError(null)}>Dismiss error</button>
    </div>}
    {!room ? <section className="display-connect" aria-labelledby="display-title">
      <span className="display-icon"><Monitor aria-hidden="true" /></span>
      <span className="eyebrow">PUBLIC BOARD</span>
      <h1 id="display-title">The room, on the big screen.</h1>
      <p>Connect this separate screen to a room’s public lobby and board. Player hands and controls never appear here.</p>
      <form onSubmit={(event) => { event.preventDefault(); void connect() }}>
        <label htmlFor="display-code">Room code</label>
        <input id="display-code" value={code} onChange={(event) => setCode(normalizeCode(event.target.value))}
          inputMode="text" autoCapitalize="characters" autoComplete="off" maxLength={6} required />
        {identity.state.phase === 'loading' && <p role="status">Preparing a private connection…</p>}
        {identity.state.phase === 'error' && <p role="alert">{identity.state.message}</p>}
        {identity.state.phase === 'verify' && <HumanCheck siteKey={identity.state.siteKey}
          resetKey={identity.resetKey} onChange={identity.setToken} />}
        <button type="submit" className="button button-primary" disabled={busy || code.length !== 6 ||
          identity.state.phase === 'loading' || identity.state.phase === 'error' ||
          (identity.state.phase === 'verify' && !identity.token)}>
          <Monitor aria-hidden="true" />{busy ? 'Connecting…' : 'Connect dashboard'}
        </button>
      </form>
      <p className="field-help">Connect a TV, laptop or tablet to follow a room without showing player hands.</p>
      <a className="button button-secondary" href="/"><ArrowLeft aria-hidden="true" />Back to YayPlay</a>
    </section> : <section className="live-display">
      <div className="display-statusbar">
        <span className="eyebrow">ROOM {room.room.code}</span>
        <p role="status">{status?.expired ? 'Room ended' : status?.stale ? 'Board stale · reconnecting' : status?.connected ? 'Connected' : 'Reconnecting…'}</p>
        <div className="display-actions">
          <button type="button" className="button button-secondary" disabled={status?.expired || !status?.connected}
            onClick={() => session.current?.requestSync()}><RefreshCw aria-hidden="true" />Sync</button>
          <button type="button" className="button button-secondary" onClick={() => void disconnect()}><LogOut aria-hidden="true" />Disconnect</button>
        </div>
      </div>
      <div className="display-join-panel">
        <div><strong>Join the room</strong><span>{window.location.host}</span></div>
        <QRCodeSVG value={`${window.location.origin}/join/${room.room.code}`} size={120} title={`Join room ${room.room.code}`} />
      </div>
      {status?.state && <PublicBoard state={status.state} />}
    </section>}
  </main>
}
