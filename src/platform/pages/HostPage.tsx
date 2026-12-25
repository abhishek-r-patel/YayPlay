import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, Play, Plus, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import type { PublicGame } from '../../games/color-clash/types'
import { GamePicker } from '../components/lobby/GamePicker'
import { HumanCheck } from '../components/lobby/HumanCheck'
import { useIdentity } from '../components/lobby/useIdentity'
import { closeRoom, createHostRoom } from '../lib/hostRoom'
import { HostSession } from '../lib/hostSession'
import type { HostStatus } from '../lib/hostSession'
import { formatCode } from '../lib/roomCode'
import type { RoomInfo } from '../types/room'

const HostView = lazy(() => import('../../games/color-clash/HostView'))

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

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Could not open the room.'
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
  const [selected, setSelected] = useState(false)
  const [seconds, setSeconds] = useState<'off' | '30' | '60' | '90'>('off')

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const current = session.current
      session.current = null
      if (current) void current.disconnect(false).catch(() => console.error('Room cleanup failed.'))
    }
  }, [])

  const create = async () => {
    if (busy || creating.current) return
    creating.current = true
    setBusy(true)
    setError(null)
    let active: HostSession | null = null
    try {
      await identity.establish()
      const created = await createHostRoom()
      if (!mounted.current) {
        await closeRoom(created.id)
        return
      }
      active = new HostSession(created, {
        onUpdate: (value) => { if (mounted.current) setStatus(value) },
        onError: (reason) => { if (mounted.current) setError(reason) },
      })
      session.current = active
      await active.connect()
      if (!mounted.current) return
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

  const endRoom = async () => {
    if (!session.current || busy || !window.confirm('End this room? Everyone will need the new code to rejoin.')) return
    setBusy(true)
    const current = session.current
    session.current = null
    try {
      await current.disconnect(true)
      setRoom(null)
      setStatus(null)
      setSelected(false)
    } catch (reason) {
      setRoom(null)
      setStatus(null)
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  return <main className="page host-page">
    <header className="masthead">
      <a className="brand" href="/">YayPlay</a>
      <span className="soft-label">HOST ON TV</span>
    </header>
    {error && <div className="notice" role="alert">{error}</div>}
    {!room ? <section className="room-setup">
      <span className="eyebrow">LET'S PLAY TOGETHER</span>
      <h1>Host game night.</h1>
      <p>Create a room, then share its code or QR with your friends.</p>
      {identity.state.phase === 'loading' && <p role="status">Preparing your room…</p>}
      {identity.state.phase === 'error' && <p role="alert">{identity.state.message}</p>}
      {identity.state.phase === 'verify' && <HumanCheck siteKey={identity.state.siteKey} resetKey={identity.resetKey} onChange={identity.setToken} />}
      <button type="button" className="button button-primary" disabled={busy || identity.state.phase === 'loading' ||
        identity.state.phase === 'error' || (identity.state.phase === 'verify' && !identity.token)} onClick={() => void create()}>
        <Plus aria-hidden="true" />{busy ? 'Creating room…' : 'Create room'}
      </button>
    </section> : <>
      <section className="room-banner">
        <div><span className="eyebrow">JOIN AT {window.location.host}</span><h1 className="room-code">{formatCode(room.code)}</h1>
          <p>Scan the QR code or enter this code on your phone.</p>
          <p role="status">{status?.connected ? 'Room connected' : 'Reconnecting room…'}</p>
        </div>
        <div className="qr"><QRCodeSVG value={`${window.location.origin}/join/${room.code}`} size={150} title="Join this room" /></div>
      </section>
      {status?.game ? <TableBoundary game={status.game} onEnd={() => session.current?.lobby()}>
        <Suspense fallback={<p role="status">Loading the game table…</p>}>
          <HostView game={status.game} onEnd={() => session.current?.lobby()} onBackToLobby={() => session.current?.lobby()} />
        </Suspense>
      </TableBoundary> : <>
        <section className="room-members">
          <h2>Players and spectators</h2>
          {status?.members.length ? <ul>{status.members.map((member, index) => <li key={member.id}>
            <span className="avatar" style={{ backgroundColor: member.color }} aria-hidden="true" />
            <strong>{member.name}</strong> · {member.role === 'player' ? `Player ${index + 1}` : 'Spectator'}
            {member.role === 'spectator' && member.requestedRole === 'player' ? ' · Waiting for a seat' : ''}
            {' · '}{member.connected ? 'Connected' : 'Disconnected'}
          </li>)}</ul> : <p>Waiting for friends to join…</p>}
        </section>
        <GamePicker onSelect={() => setSelected(true)} selected={selected} />
        <section className="start-game">
          <label htmlFor="turn-time">Turn timer</label>
          <select id="turn-time" value={seconds} onChange={(event) => {
            const value = event.target.value
            if (value === 'off' || value === '30' || value === '60' || value === '90') setSeconds(value)
          }}><option value="off">Off</option><option value="30">30 seconds</option><option value="60">60 seconds</option><option value="90">90 seconds</option></select>
          <button type="button" className="button button-primary" disabled={!selected || !status?.connected ||
            status.members.filter((member) => member.role === 'player' && member.connected).length < 2}
          onClick={() => session.current?.start(seconds === 'off' ? null : seconds === '30' ? 30 : seconds === '60' ? 60 : 90)}>
            <Play aria-hidden="true" />Start Color Clash
          </button>
          <p>At least two connected players are needed.</p>
        </section>
      </>}
      <button type="button" className="button button-secondary end-room" disabled={busy} onClick={() => void endRoom()}><X aria-hidden="true" />End room</button>
    </>}
  </main>
}
