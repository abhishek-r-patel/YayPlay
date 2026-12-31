import { useEffect, useRef, useState } from 'react'
import { Check, Clipboard, KeyRound, LogIn, LogOut, Menu, Palette, RefreshCw, RotateCcw, UserRoundMinus, UserRoundPlus, X } from 'lucide-react'
import PhoneView from '../../games/yuno/PhoneView'
import { GenericPhoneView } from '../../games/adapterViews'
import { HumanCheck } from '../components/lobby/HumanCheck'
import { QrScanner } from '../components/lobby/QrScanner'
import { avatarColors, PlayerDetails } from '../components/lobby/PlayerDetails'
import { DEFAULT_AVATAR_ID } from '../lib/avatars'
import type { AvatarId } from '../lib/avatars'
import { RoomStandings } from '../components/lobby/RoomStandings'
import { ProfileLinkControl } from '../components/lobby/ProfileLinkControl'
import { PlayerAvatar } from '../components/lobby/PlayerAvatar'
import { useIdentity } from '../components/lobby/useIdentity'
import { SoundToggle } from '../components/SoundToggle'
import { ThemeControl } from '../components/ThemeControl'
import { Brand } from '../components/Brand'
import { classifyServiceError } from '../lib/errors'
import { forgetParticipant, joinRoom, readParticipant, recoverRoom, saveParticipant, updateMemberAppearance } from '../lib/clientRoom'
import type { Participant } from '../lib/clientRoom'
import { PlayerSession } from '../lib/playerSession'
import type { PlayerStatus } from '../lib/playerSession'
import { normalizeCode } from '../lib/roomCode'
import { readSoundEnabled, saveSoundEnabled } from '../lib/sound'
import { useWakeLock } from '../lib/useWakeLock'
import type { Role } from '../types/room'
import { forgetGuestPreferences, readGuestPreferences, saveGuestPreferences } from '../lib/guestPreferences'

function errorText(error: unknown): string {
  return classifyServiceError(error, 'Could not join the room.').message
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
  const [avatarId, setAvatarId] = useState<AvatarId>(DEFAULT_AVATAR_ID)
  const [role, setRole] = useState<Role>('player')
  const [status, setStatus] = useState<PlayerStatus | null>(null)
  const [participant, setParticipant] = useState<Participant | null>(null)
  const [roomId, setRoomId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [remembered, setRemembered] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [recoveryCode, setRecoveryCode] = useState('')
  const [recoveryCopyState, setRecoveryCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const recoveryCopyAttempt = useRef(0)
  const keyDialog = useRef<HTMLDialogElement>(null)
  const menuDialog = useRef<HTMLDialogElement>(null)
  const appearanceDialog = useRef<HTMLDialogElement>(null)
  const [editColor, setEditColor] = useState(avatarColors[0]!.value)
  const [editAvatarId, setEditAvatarId] = useState<AvatarId>(DEFAULT_AVATAR_ID)
  const [appearanceError, setAppearanceError] = useState<string | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(() => readSoundEnabled())

  useWakeLock(Boolean(participant))

  const toggleSound = () => {
    setSoundEnabled((current) => {
      const next = !current
      saveSoundEnabled(next)
      return next
    })
  }

  useEffect(() => {
    recoveryCopyAttempt.current += 1
    setRecoveryCopyState('idle')
  }, [participant?.roomCode, participant?.playerId, participant?.recoveryCode])

  const copyRecoveryCode = async () => {
    const codeToCopy = participant?.recoveryCode
    if (!codeToCopy) return
    const attempt = ++recoveryCopyAttempt.current
    setRecoveryCopyState('idle')
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      if (mounted.current && recoveryCopyAttempt.current === attempt) setRecoveryCopyState('failed')
      return
    }
    try {
      await navigator.clipboard.writeText(codeToCopy)
      if (mounted.current && recoveryCopyAttempt.current === attempt) setRecoveryCopyState('copied')
    } catch {
      if (mounted.current && recoveryCopyAttempt.current === attempt) setRecoveryCopyState('failed')
    }
  }

  useEffect(() => {
    mounted.current = true
    try {
      const previous = readParticipant()
      const preferences = readGuestPreferences()
      setSaved(previous)
      if (preferences.error) setError(preferences.error)
      if (previous) {
        setName(previous.name)
        setColor(previous.color)
        setAvatarId(previous.avatarId)
        if (!initialCode) setCode(previous.roomCode)
      } else if (preferences.value) {
        setName(preferences.value.name)
        setColor(preferences.value.color)
        setAvatarId(preferences.value.avatarId)
        setRemembered(true)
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

  const attach = async (result: Awaited<ReturnType<typeof joinRoom>>) => {
    if (!mounted.current) return
    const active = new PlayerSession(result, {
      onUpdate: (value) => { if (mounted.current) setStatus(value) },
      onError: (reason) => { if (mounted.current) setError(reason) },
    })
    session.current = active
    try {
      await active.connect()
      if (mounted.current) {
        setRoomId(result.room.id)
        setParticipant(result.participant)
      }
    } catch (reason) {
      let text = errorText(reason)
      try { await active.disconnect() } catch (cleanup) { text += ` Cleanup failed: ${errorText(cleanup)}` }
      if (session.current === active) session.current = null
      throw new Error(text)
    }

  }

  const connect = async (input: {
    roomCode: string; name: string; color: string; avatarId: AvatarId; role: Role; playerId: string;
    recoveryCode?: string | null; contractVersion?: 2 | 4
  }) =>
    attach(await joinRoom(input))

  const recover = async () => {
    if (busy || joining.current) return
    joining.current = true
    setBusy(true)
    setError(null)
    try {
      const playerId = await identity.establish()
      await attach(await recoverRoom({ roomCode: code, recoveryCode, playerId }))
    } catch (reason) {
      if (mounted.current) setError(errorText(reason))
    } finally {
      joining.current = false
      if (mounted.current) setBusy(false)
    }
  }

  useEffect(() => {
    if (!savedLoaded || !saved || identity.state.phase !== 'ready' || autoAttempted.current ||
        saved.playerId !== identity.state.userId || (initialCode && normalizeCode(initialCode) !== saved.roomCode)) return
    autoAttempted.current = true
    joining.current = true
    setBusy(true)
    void connect({ ...saved, role: 'player', contractVersion: saved.contractVersion ?? 2 }).catch((reason: unknown) => {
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
      await connect({ roomCode: code, name, color, avatarId, role, playerId })
      const preferenceError = saveGuestPreferences({ name: name.trim(), color, avatarId })
      setRemembered(true)
      if (preferenceError) setError(preferenceError)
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
      await current.leaveMatch()
      await current.disconnect()
      forgetParticipant()
      recoveryCopyAttempt.current += 1
      setRecoveryCopyState('idle')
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

  const openAppearanceEditor = () => {
    if (!participant) return
    setEditColor(participant.color)
    setEditAvatarId(participant.avatarId)
    setAppearanceError(null)
    appearanceDialog.current?.showModal()
  }

  const saveAppearance = async () => {
    if (!participant || !session.current || busy) return
    setBusy(true)
    setAppearanceError(null)
    try {
      const updated = await updateMemberAppearance(session.current.roomId, editColor, editAvatarId)
      const nextParticipant: Participant = { ...participant, color: updated.color, avatarId: updated.avatarId }
      setParticipant(nextParticipant)
      setColor(updated.color)
      setAvatarId(updated.avatarId)
      saveGuestPreferences({ name: participant.name, color: updated.color, avatarId: updated.avatarId })
      saveParticipant(nextParticipant)
      session.current.requestSync()
      appearanceDialog.current?.close()
    } catch (reason) {
      setAppearanceError(errorText(reason))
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
  return <main className="page phone-page join-page">
    <header className="masthead">
      <Brand />
      <div className="masthead-tools"><span className="soft-label">CONTROLLER</span><SoundToggle enabled={soundEnabled} onToggle={toggleSound} /><ThemeControl /></div>
    </header>
    {error && <div className="notice" role="alert">
      <p>{error}</p>
      <button type="button" className="button button-secondary" onClick={() => setError(null)}>Dismiss error</button>
    </div>}
    {!participant ? <section className="join-form">
      <h1>Join the party</h1>
      {saved && identity.state.phase !== 'loading' &&
        (identity.state.phase !== 'ready' || identity.state.userId !== saved.playerId) &&
        <p className="notice">Your previous session is unavailable. Use your private recovery code to reclaim the seat, or explicitly join as a new participant.</p>}
      <div className="join-mode" role="group" aria-label="Join or recover">
        <button type="button" className={`button ${recovering ? 'button-secondary' : 'button-primary'}`}
          aria-pressed={!recovering} onClick={() => setRecovering(false)}><LogIn aria-hidden="true" />New join</button>
        <button type="button" className={`button ${recovering ? 'button-primary' : 'button-secondary'}`}
          aria-pressed={recovering} onClick={() => setRecovering(true)}><KeyRound aria-hidden="true" />Recover seat</button>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); void (recovering ? recover() : submit()) }}>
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
        {recovering ? <>
          <label htmlFor="recovery-code">Private recovery code</label>
          <input id="recovery-code" value={recoveryCode} onChange={(event) =>
            setRecoveryCode(event.target.value.toUpperCase().replace(/[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g, '').slice(0, 8))}
            autoComplete="off" maxLength={8} required />
          <p className="field-help">Eight characters. Anyone who gets this code may take the seat. A successful claim replaces it.</p>
        </> : <PlayerDetails name={name} color={color} avatarId={avatarId} onNameChange={setName}
          onColorChange={setColor} onAvatarChange={setAvatarId} />}
        {remembered && <button type="button" className="button button-quiet preference-forget" onClick={() => {
          const forgetError = forgetGuestPreferences()
          setRemembered(false)
          setName('')
          setError(forgetError)
        }}>Forget saved guest details</button>}
        {!recovering && <fieldset className="role-fieldset"><legend>Join as</legend>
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
        </fieldset>}
        {identity.state.phase === 'loading' && <p role="status">Preparing your connection…</p>}
        {identity.state.phase === 'error' && <p role="alert">{identity.state.message}</p>}
        {identity.state.phase === 'verify' && <HumanCheck siteKey={identity.state.siteKey} resetKey={identity.resetKey} onChange={identity.setToken} />}
        <button type="submit" className="button button-primary" disabled={busy || identity.state.phase === 'loading' ||
          identity.state.phase === 'error' || (identity.state.phase === 'verify' && !identity.token)}>
          {recovering ? <KeyRound aria-hidden="true" /> : <LogIn aria-hidden="true" />}
          {busy ? 'Connecting…' : recovering ? 'Recover seat' : 'Join room'}
        </button>
      </form>
    </section> : status?.state.genericGame ? <div className="phone-live-shell">
      <div className="phone-compact-bar">
        <div className="phone-compact-identity">
          <PlayerAvatar avatarId={participant.avatarId} color={participant.color} name={participant.name}
            className="phone-compact-avatar" />
          <strong>{participant.name}</strong>
          <span className={`phone-conn-dot ${status.connected ? 'is-online' : 'is-offline'}`}
            role="status" aria-label={status.expired ? 'Room ended' : status.connected ? 'Connected' : 'Reconnecting'} />
        </div>
        <button type="button" className="button button-secondary phone-tool-btn" onClick={() => session.current?.requestSync()}>
          <RefreshCw aria-hidden="true" /><span>Sync</span>
        </button>
      </div>
      <GenericPhoneView
        game={status.state.genericGame}
        privateState={status.state.genericPrivate ?? null}
        playerId={participant.playerId}
        disabled={!status.connected || status.expired}
        onAction={(payload) => session.current?.dispatchGeneric(payload)}
      />
    </div> : status?.state.game ? <div className="phone-live-shell">
      <div className="phone-compact-bar">
        <div className="phone-compact-identity">
          <PlayerAvatar avatarId={participant.avatarId} color={participant.color} name={participant.name}
            className="phone-compact-avatar" />
          <strong>{participant.name}</strong>
          <span className={`phone-conn-dot ${status.connected ? 'is-online' : 'is-offline'}`}
            role="status" aria-label={status.expired ? 'Room ended' : status.connected ? 'Connected' : 'Reconnecting'} />
        </div>
        <div className="phone-compact-tools">
          {participant.recoveryCode && (
            <button type="button" className="button button-secondary phone-tool-btn"
              onClick={() => keyDialog.current?.showModal()}>
              <KeyRound aria-hidden="true" /><span>Key</span>
            </button>
          )}
          <button type="button" className="button button-secondary phone-tool-btn"
            onClick={() => menuDialog.current?.showModal()}>
            <Menu aria-hidden="true" /><span>Menu</span>
          </button>
        </div>
      </div>

      <PhoneView game={status.state.game} hand={status.state.hand} playerId={participant.playerId}
        connected={status.connected} pending={status.pending} onAction={(action) => session.current?.dispatch(action)} />

      {status.canRetry && <button type="button" className="button button-secondary" onClick={() => session.current?.retry()}><RotateCcw aria-hidden="true" />Retry the same action</button>}

      {participant.recoveryCode && <dialog ref={keyDialog} className="phone-drawer-dialog" aria-labelledby="key-dialog-title">
        <div className="avatar-drawer-head">
          <h2 id="key-dialog-title">Private seat key</h2>
          <button type="button" className="button button-secondary avatar-drawer-close"
            onClick={() => keyDialog.current?.close()}><X aria-hidden="true" />Done</button>
        </div>
        <div className="recovery-code-panel">
          <KeyRound aria-hidden="true" />
          <div><span>Private seat recovery code</span><strong className="selectable-code">{participant.recoveryCode}</strong></div>
          <button type="button" className="button button-secondary" onClick={() => void copyRecoveryCode()}>
            <Clipboard aria-hidden="true" />Copy
          </button>
          {recoveryCopyState === 'copied' && <p className="copy-feedback" role="status">Recovery code copied.</p>}
          {recoveryCopyState === 'failed' && <p className="copy-feedback copy-feedback-error" role="alert">Could not copy the recovery code. Select and save it manually.</p>}
          <p>Save this privately. It expires with the room and can be used to take this seat after a lost tab session.</p>
        </div>
      </dialog>}

      <dialog ref={menuDialog} className="phone-drawer-dialog" aria-labelledby="menu-dialog-title">
        <div className="avatar-drawer-head">
          <h2 id="menu-dialog-title">Room menu · {participant.roomCode}</h2>
          <button type="button" className="button button-secondary avatar-drawer-close"
            onClick={() => menuDialog.current?.close()}><X aria-hidden="true" />Close</button>
        </div>
        <p role="status">{status.expired ? 'Room ended or seat expired' : status.connected ? 'Connected to the room' : 'Host unreachable or reconnecting…'}</p>
        {member && <p>{member.role === 'player' ? 'Playing' : member.requestedRole === 'player' ? 'Watching · Waiting for a seat' : 'Watching as spectator'}</p>}
        {member?.role === 'spectator' && <button type="button" className="button button-secondary" disabled={!status.connected}
          onClick={() => { session.current?.seat(member.requestedRole !== 'player'); menuDialog.current?.close() }}>
          {member.requestedRole === 'player' ? <UserRoundMinus aria-hidden="true" /> : <UserRoundPlus aria-hidden="true" />}
          {member.requestedRole === 'player' ? 'Withdraw seat request' : 'Request a seat'}
        </button>}
        <RoomStandings standings={status.state.standings ?? []} />
        {member?.role === 'player' && roomId && <ProfileLinkControl roomId={roomId} />}
        <div className="phone-actions">
          <a className="button button-secondary" href="/profile" target="_blank" rel="noopener">Optional profile</a>
          <button type="button" className="button button-secondary" disabled={status.expired || !status.connected}
            onClick={() => { session.current?.requestSync(); menuDialog.current?.close() }}><RefreshCw aria-hidden="true" />Sync room</button>
          <button type="button" className="button button-secondary" disabled={busy}
            onClick={() => { menuDialog.current?.close(); void leave() }}><LogOut aria-hidden="true" />Leave room</button>
        </div>
      </dialog>
    </div> : <>
      <section className="phone-room">
        <span className="eyebrow">ROOM {participant.roomCode}</span>
        <div className="phone-identity">
          <PlayerAvatar avatarId={participant.avatarId} color={participant.color} name={participant.name}
            className="phone-identity-avatar" />
          <h1>Hi, {participant.name}!</h1>
        </div>
        <div className="phone-appearance-bar">
          <button type="button" className="button button-secondary" disabled={busy || !status?.connected}
            onClick={openAppearanceEditor}>
            <Palette aria-hidden="true" />Change color / avatar
          </button>
        </div>
        {participant.recoveryCode && <div className="recovery-code-panel">
          <KeyRound aria-hidden="true" />
          <div><span>Private seat recovery code</span><strong className="selectable-code">{participant.recoveryCode}</strong></div>
          <button type="button" className="button button-secondary" onClick={() => void copyRecoveryCode()}>
            <Clipboard aria-hidden="true" />Copy
          </button>
          {recoveryCopyState === 'copied' && <p className="copy-feedback" role="status">Recovery code copied.</p>}
          {recoveryCopyState === 'failed' && <p className="copy-feedback copy-feedback-error" role="alert">Could not copy the recovery code. Select and save it manually.</p>}
          <p>Save this privately. It expires with the room and can be used to take this seat after a lost tab session.</p>
        </div>}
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
      <RoomStandings standings={status?.state.standings ?? []} />
      {member?.role === 'player' && roomId && <ProfileLinkControl roomId={roomId} />}
      {status?.canRetry && <button type="button" className="button button-secondary" onClick={() => session.current?.retry()}><RotateCcw aria-hidden="true" />Retry the same action</button>}
      <div className="phone-actions">
        <button type="button" className="button button-secondary" disabled={status?.expired || !status?.connected}
          onClick={() => session.current?.requestSync()}><RefreshCw aria-hidden="true" />Sync room</button>
        <button type="button" className="button button-secondary" disabled={busy} onClick={() => void leave()}><LogOut aria-hidden="true" />Leave room</button>
      </div>
    </>}
    {participant && <dialog ref={appearanceDialog} className="phone-drawer-dialog" aria-labelledby="appearance-dialog-title">
      <div className="avatar-drawer-head">
        <h2 id="appearance-dialog-title">Update color &amp; avatar</h2>
        <button type="button" className="button button-secondary avatar-drawer-close"
          onClick={() => appearanceDialog.current?.close()}><X aria-hidden="true" />Close</button>
      </div>
      {appearanceError && <p className="notice" role="alert">{appearanceError}</p>}
      <PlayerDetails
        name={participant.name}
        color={editColor}
        avatarId={editAvatarId}
        onNameChange={() => {}}
        onColorChange={setEditColor}
        onAvatarChange={setEditAvatarId}
      />
      <div className="confirm-dialog-actions">
        <button type="button" className="button button-secondary" onClick={() => appearanceDialog.current?.close()}>Cancel</button>
        <button type="button" className="button button-primary" disabled={busy} onClick={() => void saveAppearance()}>
          Save changes
        </button>
      </div>
    </dialog>}
  </main>
}
