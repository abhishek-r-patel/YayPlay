import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, LogOut, Monitor, RefreshCw } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { FullscreenButton } from '../components/FullscreenButton'
import { SoundToggle } from '../components/SoundToggle'
import { ThemeControl } from '../components/ThemeControl'
import { Brand } from '../components/Brand'
import { LiveBar } from '../components/LiveBar'
import { HumanCheck } from '../components/lobby/HumanCheck'
import { PublicBoard } from '../components/PublicBoard'
import { useIdentity } from '../components/lobby/useIdentity'
import type { JoinResult } from '../lib/clientRoom'
import { isFinalJoinError } from '../lib/clientRoom'
import { checkDisplayPairing, createDisplayPairing, joinDisplay } from '../lib/clientDisplay'
import { DisplaySession } from '../lib/displaySession'
import type { DisplayStatus } from '../lib/displaySession'
import { classifyServiceError } from '../lib/errors'
import { resetConnection } from '../lib/realtime'
import { useReconnector } from '../lib/reconnector'
import { normalizeCode } from '../lib/roomCode'
import { playSound, readSoundEnabled, saveSoundEnabled } from '../lib/sound'
import { useWakeLock } from '../lib/useWakeLock'
import { forgetDeviceValue, readDeviceValue, saveDeviceValue } from '../lib/deviceStorage'

const DISPLAY_ROOM_KEY = 'yayplay.displayRoom'
/** Each code lasts five minutes, so this covers half an hour. */
const MAX_AUTO_PAIRS = 6

function readDisplayRoom(): string | null {
  try {
    const code = readDeviceValue(DISPLAY_ROOM_KEY)
    return code && code.length === 6 && normalizeCode(code) === code ? code : null
  } catch {
    console.warn('YayPlay could not read the saved TV room.')
    return null
  }
}

/** Lets this screen return to the room after a refresh. */
function rememberDisplayRoom(code: string | null): void {
  if (code) saveDeviceValue(DISPLAY_ROOM_KEY, code)
  else forgetDeviceValue(DISPLAY_ROOM_KEY)
}

function errorText(error: unknown): string {
  return classifyServiceError(error, 'Could not connect this screen.').message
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
  const [pairStatus, setPairStatus] = useState<'idle' | 'creating' | 'waiting' | 'expired' | 'failed'>('idle')
  const lastGameVersion = useRef<string | null>(null)
  const roomCode = useRef<string | null>(null)
  const returnChecked = useRef(false)
  // How many codes this screen has made by itself, so an unattended TV stops asking.
  const autoPairs = useRef(0)
  const creatingPair = useRef(false)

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

  const openSession = (joined: JoinResult): DisplaySession => {
    const active = new DisplaySession(joined, {
      onUpdate: (value) => {
        if (!mounted.current || session.current !== active) return
        if (roomCode.current) {
          reconnector.report(!value.linkDown || value.expired)
          // While reconnecting, keep showing the last board until the room answers.
          if (!value.state.members.length && !value.expired) return
        }
        setStatus(value)
      },
      onError: (value) => { if (mounted.current && session.current === active) setError(value) },
    })
    session.current = active
    return active
  }

  const enterRoom = (joined: JoinResult) => {
    roomCode.current = joined.room.code
    rememberDisplayRoom(joined.room.code)
    setRoom(joined)
  }

  /** Connects to the same room again after the link broke or the page was refreshed. */
  const reconnect = async (): Promise<boolean> => {
    const target = roomCode.current ?? readDisplayRoom()
    if (!target) return true
    const old = session.current
    session.current = null
    if (old) {
      await old.disconnect().catch(() => undefined)
      await resetConnection()
    }
    if (!mounted.current) return true
    try {
      const joined = await joinDisplay(target, await identity.establish())
      const active = openSession(joined)
      await active.connect()
      if (!mounted.current) return true
      enterRoom(joined)
      setError(null)
      return true
    } catch (reason) {
      const failed = session.current as DisplaySession | null
      session.current = null
      await failed?.disconnect().catch(() => undefined)
      if (!isFinalJoinError(reason)) return false
      roomCode.current = null
      rememberDisplayRoom(null)
      await identity.forget()
      if (mounted.current) {
        setRoom(null)
        setStatus(null)
        setError('That room has closed. Connect this screen to a new one.')
      }
      return true
    }
  }
  const reconnector = useReconnector(reconnect, () => session.current?.requestSync())

  useEffect(() => {
    if (!status?.expired) return
    roomCode.current = null
    reconnector.stop()
    rememberDisplayRoom(null)
    void identity.forget().catch((reason: unknown) => {
      if (mounted.current) setError(errorText(reason))
    })
  }, [status?.expired])

  useEffect(() => {
    if (returnChecked.current || identity.state.phase !== 'ready') return
    returnChecked.current = true
    if (!room && readDisplayRoom()) reconnector.now()
    return () => { returnChecked.current = false }
  }, [identity.state.phase, room])

  const startPairing = async () => {
    if (busy || creatingPair.current) return
    creatingPair.current = true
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
        setPairStatus('failed')
        setError(errorText(reason))
      }
    } finally {
      creatingPair.current = false
    }
  }

  // A TV remote makes typing slow, so the pairing code appears by itself and renews when it runs out.
  useEffect(() => {
    if (room || identity.state.phase !== 'ready' || readDisplayRoom() || autoPairs.current >= MAX_AUTO_PAIRS) return
    if (pairStatus !== 'idle' && pairStatus !== 'expired') return
    if (creatingPair.current) return
    autoPairs.current += 1
    void startPairing()
  }, [room, identity.state.phase, pairStatus])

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
            const active = openSession(joined)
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
              enterRoom(joined)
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
      active = openSession(joined)
      await active.connect()
      if (mounted.current) enterRoom(joined)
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
    if (busy) return
    setBusy(true)
    const current = session.current
    session.current = null
    roomCode.current = null
    rememberDisplayRoom(null)
    reconnector.stop()
    try {
      await current?.disconnect()
      await identity.forget()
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

  const live = Boolean(room && (status?.state.game || status?.state.genericGame))
  const online = Boolean(status?.connected && !status.stale && !status.expired)
  const state = status?.expired ? 'Room ended' : status?.stale ? 'Board stale · reconnecting' : status?.connected ? 'Connected' : 'Reconnecting…'
  const tools = <><SoundToggle enabled={soundEnabled} onToggle={toggleSound} /><FullscreenButton /></>
  const roomTools = <>
    <button type="button" className="button button-secondary" disabled={status?.expired || !status?.connected}
      onClick={() => session.current?.requestSync()}><RefreshCw aria-hidden="true" />Refresh</button>
    <button type="button" className="button button-secondary" onClick={() => void disconnect()}><LogOut aria-hidden="true" />Disconnect</button>
  </>

  return <main className={`page display-page${live ? ' tv-live' : ''}`}>
    {live && room ? <LiveBar roomCode={room.room.code} online={online} state={state}>{tools}{roomTools}</LiveBar>
      : <header className="masthead">
        <Brand />
        <div className="masthead-tools">{tools}<ThemeControl /></div>
      </header>}
    {error && <div className="notice" role="alert">
      <p>{error}</p><button type="button" className="button button-secondary" onClick={() => setError(null)}>Dismiss error</button>
    </div>}
    {!room ? <section className="display-connect" aria-labelledby="display-title">
      <div className="display-pairing-box">
        <h1 id="display-title">Use this as the TV screen</h1>
        {pairStatus === 'waiting' && pairCode ? <>
          <p>Point the host’s phone camera at this square, or type the code on the host page under <strong>Connect a TV</strong>.</p>
          <div className="qr"><QRCodeSVG value={`${window.location.origin}/host?pair=${pairCode}`} size={220} title={`Pair TV ${pairCode}`} /></div>
          <p className="room-code" aria-label="TV pairing code">{pairCode}</p>
        </> : <>
          <p>{pairStatus === 'expired' ? 'That code ran out. Get a new one when you are ready.' : 'Show a square code here so the host can connect this screen without any typing.'}</p>
          <button type="button" className="button button-primary"
            disabled={busy || pairStatus === 'creating' || identity.state.phase === 'loading' || identity.state.phase === 'error' ||
              (identity.state.phase === 'verify' && !identity.token)}
            onClick={() => { autoPairs.current = 0; void startPairing() }}>
            <Monitor aria-hidden="true" />{pairStatus === 'creating' ? 'Preparing code…' : 'Show pairing QR'}
          </button>
        </>}
      </div>
      <div className="display-code-box">
        <h2>Or type the room code</h2>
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
          <Monitor aria-hidden="true" />{busy ? 'Connecting…' : 'Use this code'}
        </button>
      </form>
        <p className="field-help">Players’ cards and controls never appear on this screen.</p>
        <a className="button button-secondary" href="/"><ArrowLeft aria-hidden="true" />Back to YayPlay</a>
      </div>
    </section> : live && status ? <div className="live-main"><div className="live-table">
      <PublicBoard state={status.state} />
    </div></div> : <section className="live-display">
      <div className="display-statusbar">
        <span className="eyebrow">ROOM {room.room.code}</span>
        <p role="status">{state}</p>
        <div className="display-actions">{roomTools}</div>
      </div>
      <div className="display-join-panel">
        <div><strong>Join the room</strong><span>{window.location.host}</span></div>
        <QRCodeSVG value={`${window.location.origin}/join/${room.room.code}`} size={120} title={`Join room ${room.room.code}`} />
      </div>
      {status?.state && <PublicBoard state={status.state} />}
    </section>}
  </main>
}