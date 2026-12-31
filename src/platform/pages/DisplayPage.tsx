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
import { checkDisplayPairing, createDisplayPairing, joinDisplay } from '../lib/clientDisplay'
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
  const [showCodeEndCaret, setShowCodeEndCaret] = useState(false)
  const [room, setRoom] = useState<JoinResult | null>(null)
  const [status, setStatus] = useState<DisplayStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(() => readSoundEnabled())
  const [pairCode, setPairCode] = useState<string | null>(null)
  const [pairStatus, setPairStatus] = useState<'idle' | 'creating' | 'waiting' | 'expired'>('idle')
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

  const startPairing = async () => {
    if (busy || pairStatus === 'creating') return
    setPairStatus('creating')
    setError(null)
    try {
      await identity.establish()
      const created = await createDisplayPairing()
      if (!mounted.current) return
      setPairCode(created.pairCode)
      setPairStatus('waiting')
    } catch (reason) {
      if (mounted.current) {
        setPairStatus('idle')
        setError(errorText(reason))
      }
    }
  }

  useEffect(() => {
    if (pairStatus !== 'waiting' || !pairCode || room) return
    let stopped = false
    const timer = window.setInterval(() => {
      void (async () => {
        try {
          const result = await checkDisplayPairing(pairCode)
          if (stopped || !mounted.current) return
          if (result.status === 'expired') {
            setPairStatus('expired')
          } else if (result.status === 'approved') {
            stopped = true
            window.clearInterval(timer)
            const playerId = await identity.establish()
            const joined: JoinResult = {
              room: { id: result.roomId, code: result.roomCode, contractVersion: result.contractVersion },
              participant: {
                playerId,
                name: 'Shared display',
                color: '#00A492',
                avatarId: '08-star',
                roomCode: result.roomCode,
              },
              role: 'spectator',
              requestedRole: 'spectator',
            }
            const active = new DisplaySession(joined, {
              onUpdate: (value) => { if (mounted.current) setStatus(value) },
              onError: (value) => { if (mounted.current) setError(value) },
            })
            session.current = active
            try {
              await active.connect()
            } catch (reason) {
              session.current = null
              await active.disconnect().catch(() => console.error('Dashboard cleanup failed.'))
              if (mounted.current) {
                setPairCode(null)
                setPairStatus('idle')
                setError(errorText(reason))
              }
              return
            }
            if (mounted.current) {
              setPairCode(null)
              setPairStatus('idle')
              setRoom(joined)
            }
          }
        } catch (reason) {
          if (!stopped && mounted.current) setError(errorText(reason))
        }
      })()
    }, 2500)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [pairStatus, pairCode, room, identity])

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

  const updateCodeEndCaret = (input: HTMLInputElement) => {
    setShowCodeEndCaret(normalizeCode(input.value).length === 6 &&
      input.selectionStart === input.value.length && input.selectionEnd === input.value.length)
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
      <h1 id="display-title">The room, on the big screen</h1>
      <p>Connect this separate screen to a room’s public lobby and board. Player hands and controls never appear here.</p>
      <form onSubmit={(event) => { event.preventDefault(); void connect() }}>
        <div className="room-code-field">
          <label htmlFor="display-code">Room code</label>
          <div className="room-code-input">
            <div className="room-code-slots" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => <span key={index} />)}
            </div>
            <input id="display-code" value={code} onChange={(event) => {
              setCode(normalizeCode(event.target.value))
              updateCodeEndCaret(event.target)
            }} onFocus={(event) => updateCodeEndCaret(event.currentTarget)}
              onSelect={(event) => updateCodeEndCaret(event.currentTarget)}
              onBlur={() => setShowCodeEndCaret(false)}
              aria-describedby="display-code-help" inputMode="text" autoCapitalize="characters"
              autoComplete="off" spellCheck={false} required />
            {showCodeEndCaret && <span className="room-code-end-caret" aria-hidden="true" />}
          </div>
          <p id="display-code-help" className="field-help">6 letters or numbers</p>
        </div>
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
      <div className="display-pairing-box">
        <h2>Pair with a host (QR)</h2>
        {pairStatus === 'waiting' && pairCode ? <>
          <p className="field-help">Scan this QR from the host device or enter code <strong>{pairCode}</strong> on /host.</p>
          <div className="qr"><QRCodeSVG value={`${window.location.origin}/host?pair=${pairCode}`} size={160} title={`Pair TV ${pairCode}`} /></div>
          <p className="room-code" aria-label="TV pairing code">{pairCode}</p>
          <button type="button" className="button button-secondary" onClick={() => { setPairCode(null); setPairStatus('idle') }}>Cancel pairing</button>
        </> : <>
          <p className="field-help">Show a QR code on this TV so the host can connect it without typing on a remote.</p>
          {pairStatus === 'expired' && <p role="status">Pairing code expired. Generate a new one.</p>}
          <button type="button" className="button button-secondary"
            disabled={busy || pairStatus === 'creating' || identity.state.phase === 'loading' || identity.state.phase === 'error' ||
              (identity.state.phase === 'verify' && !identity.token)}
            onClick={() => void startPairing()}>
            <Monitor aria-hidden="true" />{pairStatus === 'creating' ? 'Preparing code…' : 'Show pairing QR'}
          </button>
        </>}
      </div>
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
      {status?.state && <PublicBoard state={status.state} roomCode={room.room.code} />}
    </section>}
  </main>
}
