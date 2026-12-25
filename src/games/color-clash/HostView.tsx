import { useEffect, useState } from 'react'
import { ArrowLeft, Square } from 'lucide-react'
import { TableScene } from '../../platform/components/three/TableScene'
import type { PublicGame } from './types'

type Props = { game: PublicGame; onEnd: () => void; onBackToLobby: () => void }

export default function HostView({ game, onEnd, onBackToLobby }: Props) {
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (game.phase !== 'call') return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [game.phase, game.callDeadline])
  const current = game.players[game.current]
  const winner = game.players.find((player) => player.id === game.winnerId)
  const caller = game.players.find((player) => player.id === game.callPlayerId)
  const label = (id: string) => {
    const index = game.players.findIndex((player) => player.id === id)
    return index < 0 ? 'Player' : `${game.players[index]!.name} (Player ${index + 1})`
  }
  const ranking = [...game.players].sort((a, b) => {
    if (a.id === game.winnerId) return -1
    if (b.id === game.winnerId) return 1
    return (game.counts[a.id] ?? 0) - (game.counts[b.id] ?? 0)
  })
  let position = 1
  const top = game.topCard.kind === 'number' ? String(game.topCard.value) :
    ({ skip: 'Skip', reverse: 'Reverse', draw2: 'Draw two', wild: 'Wild', wild4: 'Wild draw four' }[game.topCard.kind])
  return <section className="host-game">
    {game.phase === 'finished' ? <div className="podium">
      <span className="eyebrow">GAME OVER</span>
      <h1>{winner ? label(winner.id) : 'Player'} wins!</h1>
      <ol>{ranking.map((player, index) => {
        if (index > 0 && game.counts[player.id] !== game.counts[ranking[index - 1]!.id]) position = index + 1
        return <li key={player.id}>#{position} {label(player.id)} · {game.counts[player.id]} cards</li>
      })}</ol>
      <button type="button" className="button button-primary" onClick={onBackToLobby}><ArrowLeft aria-hidden="true" />Back to lobby</button>
    </div> : <>
      {failed && <p role="alert" className="notice">3D is unavailable. Showing the accessible 2D board instead.</p>}
      {!failed && <div key={game.topCard.id} className={['draw2', 'wild4', 'reverse'].includes(game.topCard.kind) ? 'table-impact' : ''}>
        <TableScene game={game} onFailure={() => setFailed(true)} />
      </div>}
      <div className="board-summary">
        <p>Active color: <strong>{game.activeColor}</strong> · Direction: {game.direction === 1 ? 'clockwise' : 'counterclockwise'}</p>
        <p>Top card: <strong>{game.topCard.color ?? 'Wild'} {top}</strong></p>
        <p role="status">{game.phase === 'call' && game.callDeadline !== null ?
          <>{caller ? label(caller.id) : 'Player'}: call last card! About <span className="game-timer">{Math.max(0, Math.ceil((game.callDeadline - now) / 1000))} seconds</span> left.</> :
          `${current ? label(current.id) : 'Player'}’s turn`}</p>
      </div>
      <div className="board-players">
        {game.players.map((player, index) => <div key={player.id} className={index === game.current ? 'active-player' : ''}>
          <strong>{label(player.id)}</strong> <span>· {game.counts[player.id]} cards · {player.connected ? 'Connected' : 'Disconnected'}</span>
        </div>)}
      </div>
      <button type="button" className="button button-secondary" onClick={onEnd}><Square aria-hidden="true" />End game</button>
    </>}
  </section>
}
