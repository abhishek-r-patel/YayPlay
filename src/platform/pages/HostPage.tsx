import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, Clipboard, ExternalLink, Eye, EyeOff, Lock, Play, Plus, Tv, Unlock, UserRoundMinus, UserRoundPlus, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { type PublicGame } from '../../games/yuno/types'
import { findGame } from '../../games/registry'
import type { GameSettings as GameSettingsValue } from '../../games/registry'
import { GameSettings } from '../components/lobby/GameSettings'
import { avatarColors, PlayerDetails } from '../components/lobby/PlayerDetails'
import { DEFAULT_AVATAR_ID } from '../lib/avatars'
import type { AvatarId } from '../lib/avatars'
import { GamePicker } from '../components/lobby/GamePicker'
import { HumanCheck } from '../components/lobby/HumanCheck'
import { PlayerList } from '../components/lobby/PlayerList'
import { QrScanner } from '../components/lobby/QrScanner'
import { RoomStandings } from '../components/lobby/RoomStandings'
import { ProfileLinkControl } from '../components/lobby/ProfileLinkControl'
import { findGameAdapter } from '../../games/adapters'
import { useIdentity } from '../components/lobby/useIdentity'
import { SoundToggle } from '../components/SoundToggle'
import { ThemeControl } from '../components/ThemeControl'
import { Brand } from '../components/Brand'
import { classifyServiceError } from '../lib/errors'
import {
  claimHostGeneration,
  clearHostCheckpoint,
  clearHostRoomHint,
  loadHostCheckpoint,
  readHostRoomHint,
  saveHostRoomHint,
} from '../lib/hostCheckpoint'
import type { LoadedCheckpoint } from '../lib/hostCheckpoint'
import { approveDisplayPairing, closeRoom, createHostRoom, createPlayingHostRoom, kickMember, setHostSeat, setRoomLock } from '../lib/hostRoom'
import { HOST_PLAY_HEARTBEAT_MS, hostPlayKey, hostPlayPath, openHostPlayChannel } from '../lib/hostPlayBridge'
import type { HostPlayMessage, HostPlaySnapshot } from '../lib/hostPlayBridge'
import { HostSession } from '../lib/hostSession'
import type { HostStatus } from '../lib/hostSession'
import { playSound, readSoundEnabled, saveSoundEnabled } from '../lib/sound'
import { useWakeLock } from '../lib/useWakeLock'
import type { RoomInfo } from '../types/room'
import { defaultGameSettings } from '../lib/gameSettings'
import PhoneView from '../../games/yuno/PhoneView'
import { GenericHostView, GenericPhoneView } from '../../games/adapterViews'

const HostView = lazy(() => import('../../games/yuno/HostView'))

class TableBoundary extends Component<{ children: ReactNode; game: PublicGame; onEnd: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    const game = this.props.game
    const player = game.players[game.current]
    return <section className="notice" role="alert">
      <p>The 3D view could not load. The game is still running.</p>
      <p>Active color: {game.activeColor}. Top card: {game.topCard.color ?? 'Wild'} {game.topCard.kind === 'number' ? game.topCard.value : game.topCard.kind}.</p>
      <p>{game.phase === 'finished' ? `${game.players.find((entry) => entry.id === game.winnerId)?.name ?? 'Player'} wins!` : `${player?.name ?? 'Player'}’s turn`}</p>
      <ul>{game.players.map((entry) => <li key={entry.id}>{entry.name}: {game.counts[entry.id]} cards</li>)}</ul>
      <button type="button" className="button button-secondary" onClick={this.props.onEnd}><ArrowLeft aria-hidden="true" />Back to lobby</button>
    </section>
  }
}

class GenericTableBoundary extends Component<{ children: ReactNode; onEnd: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <section className="notice" role="alert">
      <p>The game table could not load. The room is still connected.</p>
      <button type="button" className="button button-secondary" onClick={this.props.onEnd}><ArrowLeft aria-hidden="true" />Back to lobby</button>
    </section>
  }
}

function errorText(error: unknown): string {
  return classifyServiceError(error, 'Could not open the room.').message
}

export function HostPage() {
  const identity = useIdentity()
  const session = useRef<HostSession | null>(null)
  const mounted = useRef(false)
  const creating = useRef(false)
  const [room, setRoom] = useState<RoomInfo | null>(null)
  const [status, setStatus] = useState<HostStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [hostPlays, setHostPlays] = useState(false)
  const [hostName, setHostName] = useState('')
  const [hostColor, setHostColor] = useState(avatarColors[0]!.value)
  const [hostAvatarId, setHostAvatarId] = useState<AvatarId>(DEFAULT_AVATAR_ID)
  const [revealHand, setRevealHand] = useState(false)
  const [showInlineGenericPad, setShowInlineGenericPad] = useState(false)
  const hostPlayChannel = useRef<BroadcastChannel | null>(null)
  const latestHostStatus = useRef<HostStatus | null>(null)
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null)
  const [gameSettings, setGameSettings] = useState<GameSettingsValue>({})
  const [publishHallOfFame, setPublishHallOfFame] = useState(true)
  const [inviteCopyState, setInviteCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const inviteCopyAttempt = useRef(0)
  const [soundEnabled, setSoundEnabled] = useState(() => readSoundEnabled())
  const [roomLocked, setRoomLocked] = useState(false)
  const [pairCodeInput, setPairCodeInput] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get('pair') ?? ''
    return raw.toUpperCase().replace(/[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g, '').slice(0, 6)
  })
  const [pairNotice, setPairNotice] = useState<string | null>(null)
  const [kickTarget, setKickTarget] = useState<{ id: string; name: string } | null>(null)
  const [recoveryCandidate, setRecoveryCandidate] = useState<Extract<LoadedCheckpoint, { status: 'found' }> | null>(null)
  const kickDialog = useRef<HTMLDialogElement>(null)
  const recoveryChecked = useRef(false)
  const lastGameVersion = useRef<string | null>(null)

  useEffect(() => {
    if (room || recoveryChecked.current || identity.state.phase !== 'ready') return
    const hint = readHostRoomHint()
    if (!hint) {
      recoveryChecked.current = true
      return
    }
    recoveryChecked.current = true
    void loadHostCheckpoint(hint.id).then((loaded) => {
      if (!mounted.current) return
      if (loaded.status === 'found') {
        setRecoveryCandidate(loaded)
      } else {
        clearHostRoomHint()
      }
    }).catch(() => {
      // If v6 RPC is not yet applied or unavailable, stay on normal room setup.
    })
  }, [room, identity.state.phase])
  const endRoomDialog = useRef<HTMLDialogElement>(null)
  const endRoomButton = useRef<HTMLButtonElement>(null)

  useWakeLock(Boolean(room))

  useEffect(() => {
    const game = status?.game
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
  }, [status?.game, soundEnabled])

  const toggleSound = () => {
    setSoundEnabled((current) => {
      const next = !current
      saveSoundEnabled(next)
      return next
    })
  }
  const inviteUrl = room ? `${window.location.origin}/join/${room.code}` : ''
  const selectedGame = selectedGameId ? findGame(selectedGameId) : undefined
  const connectedPlayers = status?.members.filter((member) => member.role === 'player' && member.connected).length ?? 0
  const minPlayers = (selectedGameId && findGameAdapter(selectedGameId)?.minPlayers) || 2
  const playKey = useMemo(() => room ? hostPlayKey(room.code) : '', [room?.code])
  const startReason = !selectedGame
    ? 'Select a playable game to continue.'
    : !status?.connected
      ? 'Wait for the room connection.'
      : connectedPlayers < minPlayers
        ? `At least ${minPlayers === 1 ? 'one connected player is' : `${minPlayers} connected players are`} needed.`
        : 'Ready to start.'

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const current = session.current
      session.current = null
      if (current) void current.disconnect(false).catch(() => console.error('Room cleanup failed.'))
    }
  }, [])

  useEffect(() => {
    const hide = () => setRevealHand(false)
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('blur', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('blur', hide)
    }
  }, [])

  useEffect(() => setRevealHand(false), [status?.game?.gameId])

  useEffect(() => {
    latestHostStatus.current = status
  }, [status])

  useEffect(() => {
    if (!room) {
      hostPlayChannel.current?.close()
      hostPlayChannel.current = null
      return
    }
    const ch = openHostPlayChannel(room.code, playKey)
    if (!ch) return
    hostPlayChannel.current = ch
    const sendSnapshot = (current: HostStatus | null) => {
      if (!current) return
      const snapshot: HostPlaySnapshot = {
        roomCode: room.code,
        connected: current.connected,
        localPlayerId: current.localPlayerId ?? null,
        localPending: current.localPending ?? false,
        lastError: null,
        game: current.game ?? null,
        localHand: current.localHand ?? null,
        genericGame: current.genericGame ?? null,
        genericLocalPrivate: current.genericLocalPrivate ?? null,
      }
      ch.postMessage({ type: 'state', snapshot } satisfies HostPlayMessage)
    }
    const onMessage = (event: MessageEvent<HostPlayMessage>) => {
      const msg = event.data
      if (msg?.type === 'hello') {
        sendSnapshot(latestHostStatus.current)
      } else if (msg?.type === 'action-yuno') {
        session.current?.dispatchLocal(msg.action)
      } else if (msg?.type === 'action-generic') {
        session.current?.dispatchGenericLocal(msg.payload)
      }
    }
    ch.addEventListener('message', onMessage)
    sendSnapshot(latestHostStatus.current)
    const heartbeatTimer = window.setInterval(() => {
      ch.postMessage({ type: 'heartbeat', roomCode: room.code, ts: Date.now() } satisfies HostPlayMessage)
    }, HOST_PLAY_HEARTBEAT_MS)
    return () => {
      window.clearInterval(heartbeatTimer)
      ch.postMessage({ type: 'closed', roomCode: room.code } satisfies HostPlayMessage)
      ch.removeEventListener('message', onMessage)
      ch.close()
      if (hostPlayChannel.current === ch) hostPlayChannel.current = null
    }
  }, [room, playKey])

  useEffect(() => {
    if (!room || !hostPlayChannel.current || !status) return
    const snapshot: HostPlaySnapshot = {
      roomCode: room.code,
      connected: status.connected,
      localPlayerId: status.localPlayerId ?? null,
      localPending: status.localPending ?? false,
      lastError: null,
      game: status.game ?? null,
      localHand: status.localHand ?? null,
      genericGame: status.genericGame ?? null,
      genericLocalPrivate: status.genericLocalPrivate ?? null,
    }
    hostPlayChannel.current.postMessage({ type: 'state', snapshot } satisfies HostPlayMessage)
  }, [room, status])

  useEffect(() => {
    inviteCopyAttempt.current += 1
    setInviteCopyState('idle')
  }, [room?.id, room?.code])

  useEffect(() => {
    if (!room) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [room])

  const copyInviteLink = async () => {
    if (!inviteUrl) return
    const attempt = ++inviteCopyAttempt.current
    setInviteCopyState('idle')
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      if (mounted.current && inviteCopyAttempt.current === attempt) setInviteCopyState('failed')
      return
    }
    try {
      await navigator.clipboard.writeText(inviteUrl)
      if (mounted.current && inviteCopyAttempt.current === attempt) setInviteCopyState('copied')
    } catch {
      if (mounted.current && inviteCopyAttempt.current === attempt) setInviteCopyState('failed')
    }
  }

  const create = async () => {
    if (busy || creating.current) return
    creating.current = true
    setBusy(true)
    setError(null)
    let active: HostSession | null = null
    try {
      await identity.establish()
      const created = hostPlays ? await createPlayingHostRoom(hostName, hostColor, hostAvatarId) : await createHostRoom()
      if (!mounted.current) {
        await closeRoom(created.id)
        return
      }
      active = new HostSession(created, {
        onUpdate: (value) => {
          if (!mounted.current) return
          setStatus(value)
          if (value.connected) setError((current) =>
            current?.includes('room connection') || current?.includes('Room connection')
              ? null
              : current)
        },
        onError: (reason) => {
          if (!mounted.current) return
          setError(reason)
          hostPlayChannel.current?.postMessage({ type: 'error', roomCode: created.code, message: reason } satisfies HostPlayMessage)
        },
      })
      session.current = active
      await active.connect()
      if (!mounted.current) return
      saveHostRoomHint(created)
      setRecoveryCandidate(null)
      setRoom(created)
    } catch (reason) {
      let text = errorText(reason)
      if (active) {
        try { await active.disconnect(true) } catch (cleanup) { text += ` Cleanup failed: ${errorText(cleanup)}` }
        if (session.current === active) session.current = null
      }
      if (mounted.current) setError(text)
    } finally {
      creating.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const requestEndRoom = () => {
    if (!session.current || busy) return
    endRoomDialog.current?.showModal()
  }

  const closeEndRoomDialog = () => {
    endRoomDialog.current?.close()
    endRoomButton.current?.focus()
  }

  const toggleLock = async () => {
    if (!room || busy) return
    setBusy(true)
    setError(null)
    try {
      const next = !roomLocked
      await setRoomLock(room.id, next)
      setRoomLocked(next)
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  const pairTv = async () => {
    if (!room || busy || pairCodeInput.length !== 6) return
    setBusy(true)
    setError(null)
    setPairNotice(null)
    try {
      const result = await approveDisplayPairing(room.id, pairCodeInput)
      setPairNotice(`Connected TV display (${result.pairCode}).`)
      setPairCodeInput('')
      session.current?.requestSync()
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  const requestKick = (member: { id: string; name: string }) => {
    setKickTarget(member)
    kickDialog.current?.showModal()
  }

  const confirmKick = async () => {
    if (!room || !kickTarget || busy) return
    const target = kickTarget
    kickDialog.current?.close()
    setKickTarget(null)
    setBusy(true)
    setError(null)
    try {
      await kickMember(room.id, target.id)
      session.current?.notifyMemberRemoved(target.id)
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  const discardRecovery = async () => {
    if (!recoveryCandidate || busy) return
    setBusy(true)
    setError(null)
    try {
      await clearHostCheckpoint(recoveryCandidate.roomId).catch(() => undefined)
      await closeRoom(recoveryCandidate.roomId).catch(() => undefined)
      clearHostRoomHint()
      setRecoveryCandidate(null)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  const resumeRecoveredRoom = async () => {
    if (!recoveryCandidate || busy) return
    setBusy(true)
    setError(null)
    let active: HostSession | null = null
    try {
      const generation = await claimHostGeneration(recoveryCandidate.roomId)
      const recovered: RoomInfo = {
        id: recoveryCandidate.roomId,
        code: recoveryCandidate.roomCode,
        contractVersion: 4,
      }
      active = new HostSession(recovered, {
        onUpdate: (value) => { if (mounted.current) setStatus(value) },
        onError: (reason) => {
          if (!mounted.current) return
          setError(reason)
          hostPlayChannel.current?.postMessage({ type: 'error', roomCode: recovered.code, message: reason } satisfies HostPlayMessage)
        },
      })
      session.current = active
      await active.connect()
      if (!mounted.current) {
        await active.disconnect(false).catch(() => undefined)
        if (session.current === active) session.current = null
        return
      }
      active.restore(recoveryCandidate.payload, generation)
      setPairNotice(`Resumed room ${recovered.code} (host generation ${generation}).`)
      setRecoveryCandidate(null)
      setRoom(recovered)
    } catch (reason) {
      let text = errorText(reason)
      if (active) {
        try { await active.disconnect(false) } catch (cleanup) { text += ` Cleanup failed: ${errorText(cleanup)}` }
        if (session.current === active) session.current = null
      }
      if (mounted.current) setError(text)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  const endRoom = async () => {
    if (!session.current || busy) return
    endRoomDialog.current?.close()
    setBusy(true)
    const current = session.current
    session.current = null
    inviteCopyAttempt.current += 1
    setInviteCopyState('idle')
    try {
      if (room) await clearHostCheckpoint(room.id).catch(() => undefined)
      clearHostRoomHint()
      await current.disconnect(true)
      setRoom(null)
      setStatus(null)
      setSelectedGameId(null)
      setGameSettings({})
    } catch (reason) {
      clearHostRoomHint()
      setRoom(null)
      setStatus(null)
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  return <main className={`page host-page${status?.game ? ' host-page-live' : ''}`}>
    <header className="masthead">
      <Brand />
      <div className="masthead-tools"><span className="soft-label">BIG SCREEN HOST</span><SoundToggle enabled={soundEnabled} onToggle={toggleSound} /><ThemeControl /></div>
    </header>
    {error && <div className="notice" role="alert">{error}</div>}
    {!room ? <section className="room-setup">
      {recoveryCandidate && <div className="notice recovery-prompt" role="alertdialog" aria-labelledby="recovery-title">
        <span className="eyebrow">UNFINISHED ROOM FOUND</span>
        <h2 id="recovery-title">Resume room {recoveryCandidate.roomCode}?</h2>
        <p>{recoveryCandidate.payload.gameKey
          ? `A game of ${findGame(recoveryCandidate.payload.gameKey)?.name ?? 'an unknown title'} is unfinished.`
          : `yUno round ${recoveryCandidate.payload.round} is unfinished.`} Choose Resume to carry on from the last save or End room to start fresh.</p>
        <div className="confirm-dialog-actions">
          <button type="button" className="button button-primary" disabled={busy} onClick={() => void resumeRecoveredRoom()}>Resume match</button>
          <button type="button" className="button button-danger" disabled={busy} onClick={() => void discardRecovery()}>End room</button>
        </div>
      </div>}
      <h1>Host game night</h1>
      <p>Host from a phone, tablet, laptop or TV, then share the room code or QR.</p>
      <p className="notice host-tab-warning" role="note">
        Keep this host tab open. The host browser runs the game: after a refresh you can resume it, but closing the tab ends the match.
      </p>
      <fieldset className="host-role-fieldset">
        <legend>How will you host?</legend>
        <div className="role-options">
          <label className="role-choice">
            <input type="radio" name="host-role" checked={!hostPlays} onChange={() => setHostPlays(false)} />
            <span>Host only</span>
          </label>
          <label className="role-choice">
            <input type="radio" name="host-role" checked={hostPlays} onChange={() => setHostPlays(true)} />
            <span>Host &amp; play</span>
          </label>
        </div>
      </fieldset>
      {hostPlays && <div className="host-player-details">
        <PlayerDetails name={hostName} color={hostColor} avatarId={hostAvatarId} onNameChange={setHostName}
          onColorChange={setHostColor} onAvatarChange={setHostAvatarId} nameLabel="Host nickname" />
        <p className="field-help">Use this only on a private screen. Your hand is hidden until you reveal it.</p>
      </div>}
      {identity.state.phase === 'loading' && <p role="status">Preparing your room…</p>}
      {identity.state.phase === 'error' && <p role="alert">{identity.state.message}</p>}
      {identity.state.phase === 'verify' && <HumanCheck siteKey={identity.state.siteKey} resetKey={identity.resetKey} onChange={identity.setToken} />}
      <button type="button" className="button button-primary" disabled={busy || identity.state.phase === 'loading' ||
        identity.state.phase === 'error' || (hostPlays && !hostName.trim()) ||
        (identity.state.phase === 'verify' && !identity.token)} onClick={() => void create()}>
        <Plus aria-hidden="true" />{busy ? 'Creating room…' : 'Create room'}
      </button>
    </section> : <>
      <p className="notice host-tab-warning" role="note">
        Keep this host tab open and connected. After a refresh you can resume the match; closing the tab ends it.
      </p>
      {status?.skippable?.length ? <div className="notice host-skip" role="status">
        <p>Waiting for someone who has lost connection. They are skipped automatically after a minute.</p>
        <div className="confirm-dialog-actions">
          {status.skippable.map((player) => (
            <button key={player.id} type="button" className="button button-secondary"
              onClick={() => session.current?.skipPlayer(player.id)}>Skip {player.name}</button>
          ))}
        </div>
      </div> : null}
      {status?.genericGame ? <>
        <section className="panel host-live-panel">
          <div className="host-live-actions">
            <span className="room-code-pill">Room {room.code}</span>
            <button type="button" className="button button-secondary" onClick={() => session.current?.lobby()} disabled={status.transitioning}>
              <ArrowLeft aria-hidden="true" />Back to lobby
            </button>
          </div>
          <GenericTableBoundary onEnd={() => session.current?.lobby()}>
            <GenericHostView game={status.genericGame} onHostAction={(action) => session.current?.hostGameAction(action)} />
          </GenericTableBoundary>
          {status.genericGame.phase === 'finished' && status.resultStatus !== 'saved' && (
            <div className="notice result-pending" role="status">
              <h2>{status.resultStatus === 'failed' ? 'The result could not be saved.' : 'Saving the room result…'}</h2>
              <p>{status.resultError ?? 'Keep this host page open while YayPlay confirms the result.'}</p>
              {status.resultStatus === 'failed' && <button type="button" className="button button-secondary"
                onClick={() => session.current?.requestSync()}>Retry save</button>}
            </div>
          )}
          {status.localPlayerId ? (
            <div className="host-local-controller">
              <div className="host-play-tab-bar">
                <span>Play on a separate tab so your controls stay off the big screen.</span>
                <div className="confirm-dialog-actions">
                  <a className="button button-primary" href={hostPlayPath(room.code, playKey)} target="_blank" rel="noopener noreferrer">
                    <ExternalLink aria-hidden="true" />Open player tab
                  </a>
                  <button type="button" className="button button-secondary" onClick={() => setShowInlineGenericPad((v) => !v)}>
                    {showInlineGenericPad ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    {showInlineGenericPad ? 'Hide inline pad' : 'Show here'}
                  </button>
                </div>
              </div>
              <ProfileLinkControl roomId={room.id} />
              {showInlineGenericPad && (
                <GenericPhoneView
                  game={status.genericGame}
                  privateState={status.genericLocalPrivate ?? null}
                  playerId={status.localPlayerId}
                  disabled={status.localPending || !status.connected}
                  onAction={(payload) => session.current?.dispatchGenericLocal(payload)}
                />
              )}
            </div>
          ) : null}
        </section>
      </> : status?.game ? <>
      <section className="room-banner room-banner-live">
        <div><span className="eyebrow">JOIN AT {window.location.host}</span><h1 className="room-code">{room.code}</h1>
          <p>Scan the QR code or enter this code on your phone.</p>
          <p className={`connection-pill ${status?.connected ? 'connection-online' : 'connection-pending'}`} role="status">
            <span aria-hidden="true" />{status?.connected ? 'Room connected' : 'Reconnecting room…'}
          </p>
          <div className="invite-controls">
            <div className="invite-action-row">
              <button type="button" className="button button-secondary" onClick={() => void copyInviteLink()}>
                <Clipboard aria-hidden="true" />Copy invite link
              </button>
              <span className="invite-note">Anyone with this link can request to join this room.</span>
            </div>
            {inviteCopyState === 'copied' && <p className="copy-feedback" role="status">Invite link copied.</p>}
            {inviteCopyState === 'failed' && <div className="copy-feedback copy-feedback-error" role="alert">
              <p>Could not copy the invite link. Select and copy it manually.</p>
              <input type="text" className="invite-fallback-url" readOnly value={inviteUrl} aria-label="Invite link"
                onFocus={(event) => event.currentTarget.select()} />
            </div>}
          </div>
        </div>
        <div className="qr"><QRCodeSVG value={inviteUrl} size={150} title="Join this room" /></div>
      </section>
      {status.game.phase === 'finished' && status.resultStatus !== 'saved' ? <section className="notice result-pending" role="status">
          <span className="eyebrow">FINISHED</span>
          <h2>{status.resultStatus === 'failed' ? 'The result could not be saved.' : 'Saving the room result…'}</h2>
          <p>{status.resultError ?? 'Keep this host page open while YayPlay confirms the result. The winner is not final yet.'}</p>
          {status.resultStatus === 'failed' && <button type="button" className="button button-secondary"
            onClick={() => session.current?.requestSync()}>Retry save</button>}
        </section> : <>
          <TableBoundary game={status.game} onEnd={() => session.current?.lobby()}>
            <Suspense fallback={<p role="status">Loading the game table…</p>}>
              <HostView game={status.game} connected={status.connected} transitioning={status.transitioning}
                roomCode={room.code}
                onEnd={() => session.current?.lobby()}
                onBackToLobby={() => session.current?.lobby()} onNextRound={() => session.current?.nextRound()} />
            </Suspense>
          </TableBoundary>
          {status.game.phase === 'finished' && <RoomStandings standings={status.standings} />}
        </>}
        {status.localPlayerId && <section className="host-private-controls">
          <div className="host-private-heading">
            <div><h2>Your hand</h2></div>
            <div className="confirm-dialog-actions">
              <a className="button button-primary" href={hostPlayPath(room.code, playKey)} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden="true" />Open player tab
              </a>
              <button type="button" className="button button-secondary" onClick={() => setRevealHand((value) => !value)}>
                {revealHand ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                {revealHand ? 'Hide hand' : 'Reveal hand'}
              </button>
            </div>
          </div>
          <p>Open your hand in a separate tab, or keep this device private. Switching away hides it again.</p>
          <ProfileLinkControl roomId={room.id} />
          {revealHand && <PhoneView game={status.game} hand={status.localHand} playerId={status.localPlayerId}
            connected={status.connected} pending={status.localPending} onAction={(action) => session.current?.dispatchLocal(action)} />}
        </section>}
      </> : <>
        <div className="host-lobby-two-box">
          <div className="host-lobby-box host-lobby-room-box">
            <section className="room-banner host-room-header">
              <div><span className="eyebrow">JOIN AT {window.location.host}</span><h1 className="room-code">{room.code}</h1>
                <p>Scan the QR code or enter this code on your phone.</p>
                <p className={`connection-pill ${status?.connected ? 'connection-online' : 'connection-pending'}`} role="status">
                  <span aria-hidden="true" />{status?.connected ? 'Room connected' : 'Reconnecting room…'}
                </p>
                <div className="invite-controls">
                  <div className="invite-action-row">
                    <button type="button" className="button button-secondary" onClick={() => void copyInviteLink()}>
                      <Clipboard aria-hidden="true" />Copy invite link
                    </button>
                    <span className="invite-note">Anyone with this link can request to join this room.</span>
                  </div>
                  {inviteCopyState === 'copied' && <p className="copy-feedback" role="status">Invite link copied.</p>}
                  {inviteCopyState === 'failed' && <div className="copy-feedback copy-feedback-error" role="alert">
                    <p>Could not copy the invite link. Select and copy it manually.</p>
                    <input type="text" className="invite-fallback-url" readOnly value={inviteUrl} aria-label="Invite link"
                      onFocus={(event) => event.currentTarget.select()} />
                  </div>}
                </div>
              </div>
              <div className="qr"><QRCodeSVG value={inviteUrl} size={136} title="Join this room" /></div>
            </section>
            <section className="room-members">
              <div className="section-heading">
                <div><h2>Players and spectators</h2></div>
                <div className="room-moderation-tools">
                  <span className="soft-label">{status?.members.length ?? 0} joined</span>
                  <button type="button" className="button button-secondary" disabled={busy}
                    aria-pressed={roomLocked} onClick={() => void toggleLock()}>
                    {roomLocked ? <Lock aria-hidden="true" /> : <Unlock aria-hidden="true" />}
                    {roomLocked ? 'Room locked' : 'Lock room'}
                  </button>
                </div>
              </div>
              <PlayerList members={status?.members ?? []} hostUserId={room.hostUserId} disabled={busy}
                onKick={(member) => requestKick({ id: member.id, name: member.name })} />
              <details className="host-disclosure" open={Boolean(pairCodeInput || pairNotice)}>
                <summary><Tv aria-hidden="true" />Connect a TV display</summary>
                <div className="tv-pair-bar">
                  <label htmlFor="host-pair-code">TV pairing code</label>
                  <input id="host-pair-code" value={pairCodeInput}
                    onChange={(event) => setPairCodeInput(event.target.value.toUpperCase().replace(/[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g, '').slice(0, 6))}
                    placeholder="6-char TV code" maxLength={6} autoComplete="off" />
                  <button type="button" className="button button-secondary"
                    disabled={busy || pairCodeInput.length !== 6} onClick={() => void pairTv()}>
                    Pair TV
                  </button>
                  <QrScanner
                    disabled={busy}
                    buttonLabel="Scan TV QR Code"
                    invalidMessage="This is not a valid TV pairing QR code. Try again or enter the 6-character code."
                    onScan={(code) => setPairCodeInput(code)}
                    parse={(text, origin) => {
                      try {
                        const url = new URL(text)
                        if (url.origin !== origin) return { error: 'different-origin' }
                        const code = (url.searchParams.get('pair') ?? '').toUpperCase().replace(/[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g, '')
                        if (url.pathname.replace(/\/+$/, '') === '/host' && code.length === 6) return { code }
                        return { error: 'invalid' }
                      } catch {
                        return { error: 'invalid' }
                      }
                    }}
                  />
                  {pairNotice && <span className="copy-feedback" role="status">{pairNotice}</span>}
                </div>
              </details>
              {room.hostUserId && status?.members.some((member) => member.id === room.hostUserId) && <ProfileLinkControl roomId={room.id} />}
              <div className="host-seat-controls">
                {room.hostUserId && status?.members.some((member) => member.id === room.hostUserId) ? <>
                  <button type="button" className="button button-secondary" disabled={busy}
                    onClick={() => {
                      void (async () => {
                        setBusy(true)
                        try {
                          await setHostSeat(room, false, hostName, hostColor, hostAvatarId)
                          session.current?.requestSync()
                        } catch (reason) { setError(errorText(reason)) }
                        finally { setBusy(false) }
                      })()
                    }}>
                    <UserRoundMinus aria-hidden="true" />Leave player seat
                  </button>
                </> : (
                  <details className="host-disclosure">
                    <summary><UserRoundPlus aria-hidden="true" />Join as player</summary>
                    <div className="host-player-details">
                      <PlayerDetails name={hostName} color={hostColor} avatarId={hostAvatarId} onNameChange={setHostName}
                        onColorChange={setHostColor} onAvatarChange={setHostAvatarId} nameLabel="Host nickname" />
                      <button type="button" className="button button-secondary" disabled={busy || !hostName.trim()}
                        onClick={() => {
                          void (async () => {
                            setBusy(true)
                            try {
                              await setHostSeat(room, true, hostName, hostColor, hostAvatarId)
                              session.current?.requestSync()
                            } catch (reason) { setError(errorText(reason)) }
                            finally { setBusy(false) }
                          })()
                        }}>
                        <UserRoundPlus aria-hidden="true" />Join as player
                      </button>
                    </div>
                  </details>
                )}
              </div>
            </section>
            {(status?.standings?.length ?? 0) > 0 && <RoomStandings standings={status?.standings ?? []} />}
            <div className="host-room-box-footer">
              <button ref={endRoomButton} type="button" className="button button-danger end-room" disabled={busy}
                onClick={requestEndRoom}><X aria-hidden="true" />End room</button>
            </div>
          </div>

          <div className="host-lobby-box host-lobby-game-box">
            <section className="start-game">
              <div className="host-start-head">
                <div>
                  <h2>{selectedGame ? selectedGame.name : 'Choose a game'}</h2>
                  <p className="start-summary">{connectedPlayers} connected {connectedPlayers === 1 ? 'player' : 'players'}</p>
                </div>
                <button type="button" className="button button-primary" disabled={!selectedGame || !status?.connected ||
                  connectedPlayers < minPlayers || status.starting}
                  onClick={() => {
                    if (selectedGame) session.current?.start(selectedGame.id, gameSettings, publishHallOfFame)
                  }}>
                  <Play aria-hidden="true" />{status?.starting ? 'Starting…' : selectedGame ? `Start ${selectedGame.name}` : 'Start game'}
                </button>
              </div>
              <p className="host-start-reason" role="status">{startReason}</p>
              {selectedGame?.team ? (
                <p className="host-start-reason">Team games are not shown on the Hall of Fame.</p>
              ) : (
                <label className="setting-toggle" title="Guest names, room codes, and hands are never published">
                  <input type="checkbox" checked={publishHallOfFame} disabled={status?.starting}
                    onChange={(event) => setPublishHallOfFame(event.target.checked)} />
                  Publish opted-in winners to Hall of Fame (guests omitted)
                </label>
              )}
              {selectedGame && <GameSettings game={selectedGame} value={gameSettings} onChange={setGameSettings} disabled={status?.starting} />}
            </section>
            <div className="host-game-picker-compact">
              <GamePicker hideUpcomingDefault disabled={status?.starting} selectedId={selectedGameId ?? undefined} onSelect={(id) => {
                const game = findGame(id)
                if (!game) return
                setSelectedGameId(id)
                setGameSettings(defaultGameSettings(game.settings))
              }} />
            </div>
          </div>
        </div>
      </>}
      {Boolean(status?.game || status?.genericGame) && (
        <button ref={endRoomButton} type="button" className="button button-danger end-room" disabled={busy}
          onClick={requestEndRoom}><X aria-hidden="true" />End room</button>
      )}
      <dialog ref={endRoomDialog} className="confirm-dialog" aria-labelledby="end-room-title"
        onCancel={(event) => {
          event.preventDefault()
          closeEndRoomDialog()
        }}>
        <span className="eyebrow">CONFIRM</span>
        <h2 id="end-room-title">End this room?</h2>
        <p>Everyone will need the new code to rejoin.</p>
        <div className="confirm-dialog-actions">
          <button type="button" className="button button-secondary" onClick={closeEndRoomDialog}>Cancel</button>
          <button type="button" className="button button-danger" disabled={busy} onClick={() => void endRoom()}>
            <X aria-hidden="true" />End room
          </button>
        </div>
      </dialog>
      <dialog ref={kickDialog} className="confirm-dialog" aria-labelledby="kick-member-title"
        onCancel={(event) => {
          event.preventDefault()
          kickDialog.current?.close()
          setKickTarget(null)
        }}>
        <span className="eyebrow">REMOVE MEMBER</span>
        <h2 id="kick-member-title">Remove {kickTarget?.name ?? 'this member'}?</h2>
        <p>They will be disconnected and blocked from rejoining this room. Use Lock room or End room for extra protection.</p>
        <div className="confirm-dialog-actions">
          <button type="button" className="button button-secondary" onClick={() => {
            kickDialog.current?.close()
            setKickTarget(null)
          }}>Cancel</button>
          <button type="button" className="button button-primary" disabled={busy} onClick={() => void confirmKick()}>
            Remove
          </button>
        </div>
      </dialog>
    </>}
  </main>
}
