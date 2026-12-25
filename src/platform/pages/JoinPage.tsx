import { useEffect, useRef, useState } from 'react'
import { Check, LogIn, LogOut, RefreshCw, RotateCcw, UserRoundMinus, UserRoundPlus } from 'lucide-react'
import PhoneView from '../../games/color-clash/PhoneView'
import { HumanCheck } from '../components/lobby/HumanCheck'
import { QrScanner } from '../components/lobby/QrScanner'
import { useIdentity } from '../components/lobby/useIdentity'
import { forgetParticipant, joinRoom, readParticipant } from '../lib/clientRoom'
import type { Participant } from '../lib/clientRoom'
import { PlayerSession } from '../lib/playerSession'
import type { PlayerStatus } from '../lib/playerSession'
import { normalizeCode } from '../lib/roomCode'
import type { Role } from '../types/room'

const avatarColors = [
  { name: 'Red', value: '#b71c1c' }, { name: 'Blue', value: '#0d47a1' },
  { name: 'Green', value: '#1b5e20' }, { name: 'Yellow', value: '#ffe082' },
  { name: 'Purple', value: '#7b1fa2' }, { name: 'Pink', value: '#ad1457' },
]

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Could not join the room.'
}

export function JoinPage({ initialCode }: { initialCode: string }) {
  const identity = useIdentity()
  const session = useRef<PlayerSession | null>(null)
  const mounted = useRef(false)
  const joining = useRef(false)
  const autoAttempted = useRef(false)
  const [saved, setSaved] = useState<Participant | null>(null)
  const [savedLoaded, setSavedLoaded] = useState(false)
  const [code, setCode] = useState(normalizeCode(initialCode))
  const [showCodeEndCaret, setShowCodeEndCaret] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState(avatarColors[0]!.value)
  const [role, setRole] = useState<Role>('player')
  const [status, setStatus] = useState<PlayerStatus | null>(null)
  const [participant, setParticipant] = useState<Participant | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    mounted.current = true
    try {
      const previous = readParticipant()
      setSaved(previous)
      if (previous) {
        setName(previous.name)
        setColor(previous.color)
        if (!initialCode) setCode(previous.roomCode)
      }
    } catch (reason) {
      setError(errorText(reason))
    }
    setSavedLoaded(true)
    return () => {
      mounted.current = false
      const current = session.current
      session.current = null
      if (current) void current.disconnect().catch(() => console.error('Room cleanup failed.'))
    }
  }, [initialCode])

  const connect = async (input: { roomCode: string; name: string; color: string; role: Role; playerId: string }) => {
    const result = await joinRoom(input)
    if (!mounted.current) return
    const active = new PlayerSession(result, {
      onUpdate: (value) => { if (mounted.current) setStatus(value) },
      onError: (reason) => { if (mounted.current) setError(reason) },
    })
    session.current = active
    try {
      await active.connect()
      if (mounted.current) setParticipant(result.participant)
    } catch (reason) {
      let text = errorText(reason)
      try { await active.disconnect() } catch (cleanup) { text += ` Cleanup failed: ${errorText(cleanup)}` }
      if (session.current === active) session.current = null
      throw new Error(text)
    }
  }

  useEffect(() => {
    if (!savedLoaded || !saved || identity.state.phase !== 'ready' || autoAttempted.current ||
        saved.playerId !== identity.state.userId || (initialCode && normalizeCode(initialCode) !== saved.roomCode)) return
    autoAttempted.current = true
    joining.current = true
    setBusy(true)
    void connect({ ...saved, role: 'player' }).catch((reason: unknown) => {
      if (mounted.current) setError(`Could not reconnect: ${errorText(reason)}`)
    }).finally(() => {
      joining.current = false
      if (mounted.current) setBusy(false)
    })
  }, [savedLoaded, saved, identity.state, initialCode])

  const submit = async () => {
    if (busy || joining.current) return
    joining.current = true
    setBusy(true)
    setError(null)
    try {
      const playerId = await identity.establish()
      await connect({ roomCode: code, name, color, role, playerId })
    } catch (reason) {
      if (mounted.current) setError(errorText(reason))
    } finally {
      joining.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const leave = async () => {
    if (!session.current || busy) return
    setBusy(true)
    const current = session.current
    session.current = null
    try {
      await current.disconnect()
      forgetParticipant()
      setSaved(null)
      setParticipant(null)
      setStatus(null)
      autoAttempted.current = true
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  const member = status?.state.members.find((entry) => entry.id === participant?.playerId)
  // The native caret falls beyond the last slot when the input is full.
  const updateCodeEndCaret = (input: HTMLInputElement) => {
    setShowCodeEndCaret(normalizeCode(input.value).length === 6 &&
      input.selectionStart === input.value.length && input.selectionEnd === input.value.length)
  }
  return <main className="page phone-page">
    <header className="masthead">
      <a className="brand" href="/">YayPlay</a>
      <span className="soft-label">PHONE CONTROLLER</span>
    </header>
    {error && <div className="notice" role="alert">
      <p>{error}</p>
      <button type="button" className="button button-secondary" onClick={() => setError(null)}>Dismiss error</button>
    </div>}
    {!participant ? <section className="join-form">
      <span className="eyebrow">YOU'RE INVITED</span>
      <h1>Join the party.</h1>
      {saved && identity.state.phase !== 'loading' &&
        (identity.state.phase !== 'ready' || identity.state.userId !== saved.playerId) &&
        <p className="notice">Your previous session is unavailable. You can join as a new participant, but the old seat cannot be recovered.</p>}
      <form onSubmit={(event) => { event.preventDefault(); void submit() }}>
        <div className="room-code-field">
          <label htmlFor="room-code">Join via Room Code</label>
          <div className="room-code-input">
            <div className="room-code-slots" aria-hidden="true">
              {Array.from({ length: 6 }, (_, index) => <span key={index} />)}
            </div>
            <input id="room-code" value={code} onChange={(event) => {
              setCode(normalizeCode(event.target.value))
              updateCodeEndCaret(event.target)
            }} onFocus={(event) => updateCodeEndCaret(event.currentTarget)}
              onSelect={(event) => updateCodeEndCaret(event.currentTarget)}
              onBlur={() => setShowCodeEndCaret(false)}
              aria-describedby="room-code-help" autoCapitalize="characters" autoComplete="off"
              spellCheck={false} inputMode="text" required />
            {showCodeEndCaret && <span className="room-code-end-caret" aria-hidden="true" />}
          </div>
          <p id="room-code-help" className="field-help">6 letters or numbers</p>
          <QrScanner disabled={busy} onScan={(scannedCode) => {
            setCode(scannedCode)
            setShowCodeEndCaret(false)
          }} />
        </div>
        <label htmlFor="player-name">Player name</label>
        <input id="player-name" value={name} onChange={(event) => setName(event.target.value)}
          autoComplete="nickname" maxLength={48} required />
        <fieldset><legend>Avatar color</legend><div className="avatar-options">
          {avatarColors.map((option) => <label key={option.value} className="avatar-choice">
            <input type="radio" name="color" checked={color === option.value} onChange={() => setColor(option.value)} />
            <span className="avatar" style={{ backgroundColor: option.value }} aria-hidden="true" />{option.name}
          </label>)}
        </div></fieldset>
        <fieldset className="role-fieldset"><legend>Join as</legend>
          <div className="role-options">
            <label className="role-choice">
              <input type="radio" name="role" value="player" checked={role === 'player'} onChange={() => setRole('player')} />
              <span><Check className="role-check" aria-hidden="true" />Player</span>
            </label>
            <label className="role-choice">
              <input type="radio" name="role" value="spectator" checked={role === 'spectator'} onChange={() => setRole('spectator')} />
              <span><Check className="role-check" aria-hidden="true" />Spectator</span>
            </label>
          </div>
        </fieldset>
        {identity.state.phase === 'loading' && <p role="status">Preparing your connection…</p>}
        {identity.state.phase === 'error' && <p role="alert">{identity.state.message}</p>}
        {identity.state.phase === 'verify' && <HumanCheck siteKey={identity.state.siteKey} resetKey={identity.resetKey} onChange={identity.setToken} />}
        <button type="submit" className="button button-primary" disabled={busy || identity.state.phase === 'loading' ||
          identity.state.phase === 'error' || (identity.state.phase === 'verify' && !identity.token)}>
          <LogIn aria-hidden="true" />{busy ? 'Connecting…' : 'Join room'}
        </button>
      </form>
    </section> : <>
      <section className="phone-room">
        <span className="eyebrow">ROOM {participant.roomCode}</span>
        <h1>Hi, {participant.name}!</h1>
        <p role="status">{status?.expired ? 'Room ended or seat expired' : status?.connected ? 'Connected to the room' : 'Host unreachable or reconnecting…'}</p>
        {member && <p>{member.role === 'player' ? 'Playing' : member.requestedRole === 'player' ? 'Watching · Waiting for a seat' : 'Watching as spectator'}</p>}
        {member?.role === 'spectator' && <button type="button" className="button button-secondary" disabled={!status?.connected}
          onClick={() => session.current?.seat(member.requestedRole !== 'player')}>
          {member.requestedRole === 'player' ? <UserRoundMinus aria-hidden="true" /> : <UserRoundPlus aria-hidden="true" />}
          {member.requestedRole === 'player' ? 'Withdraw seat request' : 'Request a seat'}
        </button>}
      </section>
      {status?.state.game ? <PhoneView game={status.state.game} hand={status.state.hand} playerId={participant.playerId}
        connected={status.connected} pending={status.pending} onAction={(action) => session.current?.dispatch(action)} /> :
        <p role="status">Waiting for the host to start a game…</p>}
      {status?.canRetry && <button type="button" className="button button-secondary" onClick={() => session.current?.retry()}><RotateCcw aria-hidden="true" />Retry the same action</button>}
      <div className="phone-actions">
        <button type="button" className="button button-secondary" onClick={() => session.current?.requestSync()}><RefreshCw aria-hidden="true" />Sync room</button>
        <button type="button" className="button button-secondary" disabled={busy} onClick={() => void leave()}><LogOut aria-hidden="true" />Leave room</button>
      </div>
    </>}
  </main>
}
