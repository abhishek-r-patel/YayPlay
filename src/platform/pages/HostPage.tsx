import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, Clipboard, ExternalLink, Eye, EyeOff, Lock, Play, Plus, RotateCcw, SkipForward, Tv, Unlock, UserRoundMinus, UserRoundPlus, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { type PublicGame } from '../../games/yuno/types'
import { findGame } from '../../games/registry'
import type { GameSettings as GameSettingsValue } from '../../games/registry'
import { GameSettings } from '../components/lobby/GameSettings'
import { avatarColors, PlayerDetails } from '../components/lobby/PlayerDetails'
import { DEFAULT_AVATAR_ID } from '../lib/avatars'
import type { AvatarId } from '../lib/avatars'
import { GamePicker } from '../components/lobby/GamePicker'
import { GameGuide, HowToPlay } from '../components/lobby/GameGuide'
import { HumanCheck } from '../components/lobby/HumanCheck'
import { PlayerList } from '../components/lobby/PlayerList'
import { QrScanner } from '../components/lobby/QrScanner'
import { RoomStandings } from '../components/lobby/RoomStandings'
import { ProfileLinkControl } from '../components/lobby/ProfileLinkControl'
import { SeatRequests } from '../components/lobby/SeatRequests'
import { findGameAdapter } from '../../games/adapters'
import { useIdentity } from '../components/lobby/useIdentity'
import { SoundToggle } from '../components/SoundToggle'
import { ThemeControl } from '../components/ThemeControl'
import { Brand } from '../components/Brand'
import { LiveBar } from '../components/LiveBar'
import { classifyServiceError } from '../lib/errors'
import {
  claimHostGeneration,
  clearHostCheckpoint,
  clearHostRoomHint,
  loadHostCheckpoint,
  readHostRoomHint,
  saveHostRoomHint,
} from '../lib/hostCheckpoint'
import type { HostCheckpointPayload } from '../lib/hostCheckpoint'
import {
  approveDisplayPairing, closeRoom, createHostRoom, createPlayingHostRoom, kickMember, returnToLobby, setHostSeat, setRoomLock,
} from '../lib/hostRoom'
import { HOST_PLAY_HEARTBEAT_MS, hostPlayKey, hostPlayPath, isConnectionWarning, openHostPlayChannel } from '../lib/hostPlayBridge'
import type { HostPlayMessage, HostPlaySnapshot } from '../lib/hostPlayBridge'
import { codelessReturnEnabled } from '../lib/clientRoom'
import { answerSeatClaim, listSeatRequests } from '../lib/seatClaims'
import type { SeatClaim } from '../lib/seatClaims'
import { HostSession } from '../lib/hostSession'
import type { HostStatus } from '../lib/hostSession'
import { resetConnection } from '../lib/realtime'
import { useReconnector } from '../lib/reconnector'
import { startTicker } from '../lib/ticker'
import { playSound, readSoundEnabled, saveSoundEnabled } from '../lib/sound'
import { useWakeLock } from '../lib/useWakeLock'
import type { RoomInfo } from '../types/room'
import { defaultGameSettings } from '../lib/gameSettings'
import PhoneView from '../../games/yuno/PhoneView'
import { YunoGuide } from '../../games/yuno/YunoGuide'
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
      <button type="button" className="button button-secondary" onClick={this.props.onEnd}><ArrowLeft aria-hidden="true" />Choose another game</button>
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
      <button type="button" className="button button-secondary" onClick={this.props.onEnd}><ArrowLeft aria-hidden="true" />Choose another game</button>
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
  // A phone that hosts and plays is the player's controller first; the board is one tap away.
  const [showInlineGenericPad, setShowInlineGenericPad] = useState(() => window.matchMedia('(max-width: 760px)').matches)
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
  const [returning, setReturning] = useState<{ id: string; code: string } | null>(null)
  const [restoring, setRestoring] = useState(false)
  const roomRef = useRef<RoomInfo | null>(null)
  // The running match, held while the link is rebuilt.
  const heldMatch = useRef<{ payload: HostCheckpointPayload | null; generation: number } | null>(null)
  const kickDialog = useRef<HTMLDialogElement>(null)
  const startButton = useRef<HTMLButtonElement>(null)
  const chosenBy = useRef<'keyboard' | 'pointer' | null>(null)
  const startPanel = useRef<HTMLElement>(null)
  const gameDetails = useRef<HTMLDivElement>(null)
  const movedByKey = useRef(false)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const recoveryChecked = useRef(false)
  const lastGameVersion = useRef<string | null>(null)
  const [seatRequests, setSeatRequests] = useState<SeatClaim[]>([])
  const [seatRequestBusy, setSeatRequestBusy] = useState(false)
  const [seatRequestNotice, setSeatRequestNotice] = useState<string | null>(null)
  const latestSeatRequests = useRef<SeatClaim[]>([])
  const latestSeatRequestNotice = useRef<string | null>(null)
  const seatAnswering = useRef(false)
  const seatRequestRevision = useRef(0)
  const seatSound = useRef(soundEnabled)

  useEffect(() => { seatSound.current = soundEnabled }, [soundEnabled])

  useEffect(() => {
    if (!room || !codelessReturnEnabled()) return
    let active = true
    let polling = false
    latestSeatRequests.current = []
    setSeatRequests([])
    setSeatRequestNotice(null)
    const poll = async () => {
      if (polling) return
      polling = true
      const revision = seatRequestRevision.current
      try {
        const claims = await listSeatRequests(room.id)
        if (!active || revision !== seatRequestRevision.current) return
        if (claims.some((claim) => claim.roomCode !== room.code)) throw new Error('The server returned another room’s requests.')
        if (claims.some((claim) => !latestSeatRequests.current.some((previous) => previous.id === claim.id))) {
          playSound('yourTurn', seatSound.current)
        }
        latestSeatRequests.current = claims
        setSeatRequests(claims)
        setSeatRequestNotice(null)
      } catch (reason) {
        if (active) setSeatRequestNotice(errorText(reason))
      } finally { polling = false }
    }
    void poll()
    const stop = startTicker(() => void poll(), 5000)
    return () => { active = false; stop() }
  }, [room])

  const answerReturn = async (claimId: string, allow: boolean) => {
    const currentRoom = roomRef.current
    if (!currentRoom || !codelessReturnEnabled() || seatAnswering.current) return
    if (!latestSeatRequests.current.some((claim) => claim.id === claimId)) {
      setSeatRequestNotice('This return request is no longer waiting.')
      return
    }
    seatAnswering.current = true
    seatRequestRevision.current++
    setSeatRequestBusy(true)
    setSeatRequestNotice(null)
    try {
      const answer = await answerSeatClaim(currentRoom.id, claimId, allow)
      if (!mounted.current || roomRef.current?.id !== currentRoom.id) return
      if (answer.roomCode !== currentRoom.code) throw new Error('The server returned another room’s answer.')
      if (answer.status === 'pending') throw new Error('The host’s answer was not saved. Please try again.')
      latestSeatRequests.current = latestSeatRequests.current.filter((claim) => claim.id !== claimId)
      setSeatRequests(latestSeatRequests.current)
      if (answer.status === 'cancelled' || answer.status === 'expired') {
        setSeatRequestNotice(answer.reason || 'This request ended without moving the place.')
      }
      session.current?.requestSync()
    } catch (reason) {
      if (mounted.current) setSeatRequestNotice(errorText(reason))
    } finally {
      seatAnswering.current = false
      if (mounted.current) setSeatRequestBusy(false)
    }
  }

  const openSession = (info: RoomInfo): HostSession => {
    const active = new HostSession(info, {
      onUpdate: (value) => {
        if (!mounted.current || session.current !== active) return
        setStatus(value)
        if (roomRef.current) reconnector.report(value.connected)
        if (value.connected) setError((current) => current && isConnectionWarning(current) ? null : current)
      },
      onError: (reason) => {
        if (!mounted.current || session.current !== active) return
        setError(reason)
        hostPlayChannel.current?.postMessage({ type: 'error', roomCode: info.code, message: reason } satisfies HostPlayMessage)
      },
    })
    session.current = active
    return active
  }

  const enterRoom = (info: RoomInfo) => {
    roomRef.current = info
    setRoom(info)
  }

  const dropSession = async () => {
    const old = session.current
    session.current = null
    await old?.disconnect(false).catch(() => undefined)
  }

  /** Reopens the same room after the page was refreshed. */
  const returnToRoom = async (): Promise<boolean> => {
    const hint = readHostRoomHint()
    if (!hint || identity.state.phase !== 'ready') return true
    const hostUserId = identity.state.userId
    const loaded = await loadHostCheckpoint(hint.id)
    if (loaded.status === 'expired') {
      clearHostRoomHint()
      await identity.forget()
      if (mounted.current) {
        setReturning(null)
        setError('That room has closed. Create a new one to keep playing.')
      }
      return true
    }
    let generation = 1
    if (loaded.status === 'found') generation = await claimHostGeneration(hint.id)
    // Nothing is saved in the lobby or once a game is over, so the room opens at the lobby.
    else await returnToLobby(hint.id)
    if (!mounted.current) return true
    const info: RoomInfo = { id: hint.id, code: loaded.roomCode, contractVersion: 4, hostUserId }
    const active = openSession(info)
    try {
      await active.connect(loaded.status === 'found' ? { payload: loaded.payload, generation } : undefined)
    } catch (reason) {
      await dropSession()
      throw reason
    }
    if (!mounted.current) return true
    setRoomLocked(loaded.locked)
    setReturning(null)
    setError(null)
    saveHostRoomHint(info)
    enterRoom(info)
    return true
  }

  /** Replaces a broken link without losing the game, which lives in this page. */
  const rebuildLink = async (info: RoomInfo): Promise<boolean> => {
    if (session.current) {
      heldMatch.current = { payload: session.current.matchPayload(), generation: session.current.generation }
    }
    const held = heldMatch.current
    await dropSession()
    await resetConnection()
    if (!mounted.current || roomRef.current !== info) return true
    const active = openSession(info)
    try {
      await active.connect(held?.payload ? { payload: held.payload, generation: held.generation } : undefined)
    } catch (reason) {
      await dropSession()
      throw reason
    }
    heldMatch.current = null
    return true
  }

  const reconnector = useReconnector(
    async () => {
      try {
        return await (roomRef.current ? rebuildLink(roomRef.current) : returnToRoom())
      } catch (reason) {
        if (mounted.current) setError(errorText(reason))
        throw reason
      }
    },
    () => session.current?.wake(),
  )

  useEffect(() => {
    if (room || recoveryChecked.current || identity.state.phase !== 'ready') return
    recoveryChecked.current = true
    const hint = readHostRoomHint()
    if (!hint) return
    setReturning(hint)
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (navigation?.type === 'reload') {
      setRestoring(true)
      reconnector.now()
    }
    return () => { recoveryChecked.current = false }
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
    ? 'Pick a game to start.'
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

  // The setup form can leave a small screen scrolled down, which would hide the new room code.
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [room?.code])

  // The room code stays in view until a remote starts choosing and the rules need the space.
  useEffect(() => {
    if (!previewId || !movedByKey.current) return
    movedByKey.current = false
    if (gameDetails.current!.getBoundingClientRect().bottom > window.innerHeight) startPanel.current?.scrollIntoView({ block: 'start' })
  }, [previewId])

  // With a remote or keyboard, move straight to Start. On a phone the list is long, so bring Start and the rules into view.
  useEffect(() => {
    const by = chosenBy.current
    chosenBy.current = null
    if (by === 'keyboard') startButton.current?.focus()
    else if (by === 'pointer' && window.matchMedia('(max-width: 899px)').matches) {
      startPanel.current?.scrollIntoView({ block: 'start' })
    }
  }, [selectedGameId])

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
        if (codelessReturnEnabled()) ch.postMessage({
          type: 'seat-requests', roomCode: room.code, claims: latestSeatRequests.current,
          busy: seatAnswering.current, notice: latestSeatRequestNotice.current,
        } satisfies HostPlayMessage)
      } else if (msg?.type === 'action-yuno') {
        session.current?.dispatchLocal(msg.action)
      } else if (msg?.type === 'action-generic') {
        session.current?.dispatchGenericLocal(msg.payload)
      } else if (msg?.type === 'seat-answer' && codelessReturnEnabled()) {
        if (msg.roomCode !== room.code || typeof msg.allow !== 'boolean' || typeof msg.claimId !== 'string') {
          setSeatRequestNotice('An invalid return answer was rejected.')
          return
        }
        void answerReturn(msg.claimId, msg.allow)
      }
    }
    ch.addEventListener('message', onMessage)
    sendSnapshot(latestHostStatus.current)
    if (codelessReturnEnabled()) ch.postMessage({
      type: 'seat-requests', roomCode: room.code, claims: latestSeatRequests.current,
      busy: seatAnswering.current, notice: null,
    } satisfies HostPlayMessage)
    const stopHeartbeat = startTicker(() => {
      ch.postMessage({ type: 'heartbeat', roomCode: room.code, ts: Date.now() } satisfies HostPlayMessage)
    }, HOST_PLAY_HEARTBEAT_MS)
    return () => {
      stopHeartbeat()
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
    if (!room || !codelessReturnEnabled()) return
    latestSeatRequestNotice.current = seatRequestNotice
    hostPlayChannel.current?.postMessage({
      type: 'seat-requests', roomCode: room.code, claims: seatRequests,
      busy: seatRequestBusy, notice: seatRequestNotice,
    } satisfies HostPlayMessage)
  }, [room, seatRequests, seatRequestBusy, seatRequestNotice])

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
      active = openSession(created)
      await active.connect()
      if (!mounted.current) return
      saveHostRoomHint(created)
      enterRoom(created)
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

  /** Ends a room this page could not get back into. */
  const abandonRoom = async () => {
    if (!returning || busy) return
    reconnector.stop()
    setBusy(true)
    setError(null)
    try {
      await closeRoom(returning.id)
      clearHostRoomHint()
      await identity.forget()
      if (mounted.current) setReturning(null)
    } catch (reason) {
      if (mounted.current) setError(errorText(reason))
    } finally {
      if (mounted.current) {
        setRestoring(false)
        setBusy(false)
      }
    }
  }

  const endRoom = async () => {
    if (!session.current || busy) return
    endRoomDialog.current?.close()
    setBusy(true)
    const current = session.current
    session.current = null
    roomRef.current = null
    heldMatch.current = null
    reconnector.stop()
    inviteCopyAttempt.current += 1
    setInviteCopyState('idle')
    try {
      if (room) await clearHostCheckpoint(room.id).catch(() => undefined)
      await current.disconnect(true)
      clearHostRoomHint()
      await identity.forget()
      setRoom(null)
      setStatus(null)
      setSelectedGameId(null)
      setGameSettings({})
    } catch (reason) {
      setRoom(null)
      setStatus(null)
      setReturning(readHostRoomHint())
      setRestoring(false)
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  const live = Boolean(room && (status?.game || status?.genericGame))
  const finished = (status?.genericGame ?? status?.game)?.phase === 'finished'
  const showPad = Boolean(status?.localPlayerId) && (status?.game ? revealHand : showInlineGenericPad)
  return <main className={`page host-page${live ? ' tv-live' : ''}`}>
    {!live && <header className="masthead">
      <Brand />
      <div className="masthead-tools"><span className="soft-label">BIG SCREEN HOST</span><SoundToggle enabled={soundEnabled} onToggle={toggleSound} /><ThemeControl /></div>
    </header>}
    {error && <div className="notice" role="alert">{error}</div>}
    {room && codelessReturnEnabled() && <>
      {seatRequestNotice && <p className="notice" role="alert">{seatRequestNotice}</p>}
      <SeatRequests claims={seatRequests} busy={seatRequestBusy || !status?.connected}
        onAnswer={(id, allow) => void answerReturn(id, allow)} />
    </>}
    {room && status && !status.connected && <p className="notice" role="status">Connection lost. Reconnecting to the room…</p>}
    {!room && returning ? <section className="room-setup">
      <h1>{restoring ? `Returning to room ${returning.code}…` : `Room ${returning.code} is saved`}</h1>
      <p role="status">Your players and any unfinished game are kept.{restoring ? ' This keeps trying until it works.' : ' Choose whether to carry on or start fresh.'}</p>
      {!restoring && <button type="button" className="button button-primary" disabled={busy}
        onClick={() => { setRestoring(true); reconnector.now() }}>Go back to room</button>}
      <button type="button" className="button button-danger" disabled={busy} onClick={() => void abandonRoom()}>
        <X aria-hidden="true" />End it and start a new one
      </button>
    </section> : !room ? <section className="room-setup">
      <h1>Host game night</h1>
      <p>Host from a phone, tablet, laptop or TV, then share the room code or QR.</p>
      <p className="notice host-tab-warning" role="note">
        Keep this host tab open: it runs the game. If you close it, reopen /host on this device to carry on.
      </p>
      <fieldset className="host-role-fieldset">
        <legend>How will you host?</legend>
        <div className="role-options">
          <label className="role-choice">
            <input type="radio" name="host-role" checked={!hostPlays} onChange={() => setHostPlays(false)} />
            <span>Just run the game</span>
          </label>
          <label className="role-choice">
            <input type="radio" name="host-role" checked={hostPlays} onChange={() => setHostPlays(true)} />
            <span>Run it and play</span>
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
      {!live && <p className="notice host-tab-warning" role="note">
        Keep this host tab open: it runs the game. If you close it, reopen /host on this device to carry on.
      </p>}
      {status?.skippable?.length ? <div className="notice host-skip" role="status">
        <p>Waiting for someone who has lost connection. They are skipped automatically after a minute.</p>
        <div className="confirm-dialog-actions">
          {status.skippable.map((player) => (
            <button key={player.id} type="button" className="button button-secondary"
              onClick={() => session.current?.skipPlayer(player.id)}>Skip {player.name}</button>
          ))}
        </div>
      </div> : null}
      {status && live ? <>
        <LiveBar roomCode={room.code} online={status.connected} state={status.connected ? 'Connected' : 'Reconnecting…'}>
          {status.genericGame?.nextRound && status.genericGame.roundPoints && <button type="button" className="button button-primary"
            onClick={() => session.current?.hostGameAction({ type: 'next-round' })}><SkipForward aria-hidden="true" />Next round now</button>}
          {finished && status.canReplay && <button type="button" className="button button-primary" autoFocus disabled={status.transitioning || !status.connected}
            onClick={() => session.current?.playAgain()}><RotateCcw aria-hidden="true" />Play again</button>}
          <button type="button" className="button button-secondary" disabled={status.transitioning}
            onClick={() => session.current?.lobby()}><ArrowLeft aria-hidden="true" />Choose another game</button>
          {status.localPlayerId && <>
            <button type="button" className="button button-secondary" aria-pressed={showPad}
              onClick={() => status.game ? setRevealHand(!showPad) : setShowInlineGenericPad(!showPad)}>
              {showPad ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              {status.game ? (showPad ? 'Hide hand' : 'Reveal hand') : showPad ? 'Hide my controls' : 'Show my controls'}
            </button>
            <a className="button button-secondary wide-only" href={hostPlayPath(room.code, playKey)} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden="true" />Open player tab
            </a>
          </>}
          {status.genericGame ? <GameGuide gameId={status.genericGame.gameKey} /> : <YunoGuide />}
          <SoundToggle enabled={soundEnabled} onToggle={toggleSound} />
          <button ref={endRoomButton} type="button" className="button button-danger" disabled={busy} onClick={requestEndRoom}><X aria-hidden="true" />End room</button>
        </LiveBar>
        {finished && status.resultStatus !== 'saved' && <div className="live-note" role="status">
          <p>{status.resultStatus === 'failed' ? `The result could not be saved. ${status.resultError ?? ''}` : 'Saving the room result… Keep this page open.'}</p>
          {status.resultStatus === 'failed' && <button type="button" className="button button-secondary"
            onClick={() => session.current?.requestSync()}>Retry save</button>}
        </div>}
        <div className={`live-main${showPad ? ' with-pad' : ''}`}>
          <div className="live-table">
            {status.genericGame ? <GenericTableBoundary onEnd={() => session.current?.lobby()}>
              <GenericHostView game={status.genericGame} standings={status.standings} onHostAction={(action) => session.current?.hostGameAction(action)} />
            </GenericTableBoundary> : status.game ? <TableBoundary game={status.game} onEnd={() => session.current?.lobby()}>
              <Suspense fallback={<p role="status">Loading the game table…</p>}>
                <HostView game={status.game} connected={status.connected} transitioning={status.transitioning}
                  showControls={false} showThemeControl={false}
                  onEnd={() => session.current?.lobby()}
                  onBackToLobby={() => session.current?.lobby()} onNextRound={() => session.current?.nextRound()} />
              </Suspense>
            </TableBoundary> : null}
          </div>
          {showPad && status.localPlayerId && <aside className="live-pad" aria-label="Your own controls">
            {status.genericGame ? <GenericPhoneView
              game={status.genericGame}
              privateState={status.genericLocalPrivate ?? null}
              playerId={status.localPlayerId}
              disabled={status.localPending || !status.connected}
              onAction={(payload) => session.current?.dispatchGenericLocal(payload)}
            /> : status.game ? <PhoneView game={status.game} hand={status.localHand} playerId={status.localPlayerId}
              connected={status.connected} pending={status.localPending} onAction={(action) => session.current?.dispatchLocal(action)} /> : null}
          </aside>}
        </div>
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
                <div><h2>Who is here</h2></div>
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
                <summary><Tv aria-hidden="true" />Connect a TV</summary>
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
            <section className="start-game" ref={startPanel}>
              <div className="host-start-head">
                <div>
                  <h2>{selectedGame ? selectedGame.name : 'Choose a game'}</h2>
                  <p className="start-summary">{connectedPlayers} connected {connectedPlayers === 1 ? 'player' : 'players'}. <strong role="status">{startReason}</strong></p>
                </div>
                <button ref={startButton} type="button" className="button button-primary" disabled={!selectedGame || !status?.connected ||
                  connectedPlayers < minPlayers || status.starting}
                  onClick={() => {
                    if (selectedGame) session.current?.start(selectedGame.id, gameSettings, publishHallOfFame)
                  }}>
                  <Play aria-hidden="true" />{status?.starting ? 'Starting…' : selectedGame ? `Start ${selectedGame.name}` : 'Start game'}
                </button>
              </div>
            </section>
            <div className="host-game-details" ref={gameDetails}>
              <HowToPlay gameId={previewId ?? selectedGameId} />
              {selectedGame && <GameSettings game={selectedGame} value={gameSettings} onChange={setGameSettings} disabled={status?.starting} />}
              {selectedGame?.team ? (
                <p className="host-start-reason">Team games are not shown on the Hall of Fame.</p>
              ) : (
                <label className="setting-toggle" title="Guest names, room codes, and hands are never published">
                  <input type="checkbox" checked={publishHallOfFame} disabled={status?.starting}
                    onChange={(event) => setPublishHallOfFame(event.target.checked)} />
                  Publish opted-in winners to Hall of Fame (guests omitted)
                </label>
              )}
            </div>
            <div className="host-game-picker-compact" onKeyDownCapture={(event) => {
              movedByKey.current = event.key.startsWith('Arrow')
            }}>
              <GamePicker hideUpcomingDefault disabled={status?.starting} selectedId={selectedGameId ?? undefined} compact onPreview={setPreviewId} onSelect={(id, byKeyboard) => {
                const game = findGame(id)
                if (!game) return
                setSelectedGameId(id)
                setGameSettings(defaultGameSettings(game.settings))
                chosenBy.current = byKeyboard ? 'keyboard' : 'pointer'
              }} />
            </div>
          </div>
        </div>
      </>}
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
