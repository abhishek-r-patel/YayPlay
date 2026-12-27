import { useEffect, useState } from 'react'
import { ArrowLeft, Play, Square } from 'lucide-react'
import { TableScene } from '../../platform/components/three/TableScene'
import type { PublicGame } from './types'
import { TARGET_SCORE } from './types'

type Props = {
  game: PublicGame
  onEnd: () => void
  onBackToLobby: () => void
  onNextRound?: () => void
}

export default function HostView({ game, onEnd, onBackToLobby, onNextRound }: Props) {
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (game.phase !== 'challenge') return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [game.phase, game.challengeDeadline])
  const current = game.players[game.current]
  const winner = game.players.find((player) => player.id === game.winnerId)
  const roundWinner = game.players.find((player) => player.id === game.roundWinnerId)
  const challengePlayer = game.players.find((player) => player.id === game.challengePlayerId)
  const label = (id: string) => {
    const index = game.players.findIndex((player) => player.id === id)
    return index < 0 ? 'Player' : `${game.players[index]!.name} (Player ${index + 1})`
  }
  const scoreOrder = [...game.players]
    .filter((player) => !game.dqPlayerIds.includes(player.id))
    .sort((left, right) => (game.scores[right.id] ?? 0) - (game.scores[left.id] ?? 0))
  let position = 1
  const top = game.topCard.kind === 'number' ? String(game.topCard.value) :
    ({ skip: 'Skip', reverse: 'Reverse', draw2: 'Draw two', wild: 'Wild', wild4: 'Wild draw four' }[game.topCard.kind])
  if (game.phase === 'round-ended' || game.phase === 'finished') {
    return <section className="host-game">
      <div className="podium">
        <span className="eyebrow">{game.phase === 'finished' ? 'MATCH OVER' : `ROUND ${game.round} COMPLETE`}</span>
        <h1>{game.walkover
          ? `${winner ? label(winner.id) : 'Player'} wins by walkover`
          : !winner && game.phase === 'finished'
            ? 'The game ended without a winner'
            : game.phase === 'finished'
            ? `${winner ? label(winner.id) : 'Player'} reaches ${TARGET_SCORE}!`
            : `${roundWinner ? label(roundWinner.id) : 'Player'} wins the round!`}</h1>
        {!game.walkover && roundWinner && <p className="round-points">{label(roundWinner.id)} earns {game.roundPoints} points.</p>}
        <ol>{scoreOrder.map((player, index) => {
          if (index > 0 && game.scores[player.id] !== game.scores[scoreOrder[index - 1]!.id]) position = index + 1
          return <li key={player.id}>#{position} {label(player.id)} · {game.scores[player.id] ?? 0} points</li>
        })}</ol>
        {game.dqPlayerIds.length > 0 && <p>DQ: {game.dqPlayerIds.map((id) => label(id)).join(', ')}</p>}
        {game.phase === 'round-ended'
          ? <button type="button" className="button button-primary" onClick={onNextRound}><Play aria-hidden="true" />Next round</button>
          : <button type="button" className="button button-primary" onClick={onBackToLobby}><ArrowLeft aria-hidden="true" />Back to lobby</button>}
      </div>
    </section>
  }
  return <section className="host-game">
    {failed && <p role="alert" className="notice">3D is unavailable. Showing the accessible 2D board instead.</p>}
    {!failed && <div key={game.topCard.id} className={['draw2', 'wild4', 'reverse'].includes(game.topCard.kind) ? 'table-impact' : ''}>
      <TableScene game={game} onFailure={() => setFailed(true)} />
    </div>}
    <div className="board-summary">
      <p>Round {game.round} · First to {TARGET_SCORE} points · Active color: <strong>{game.activeColor}</strong> · {game.direction === 1 ? 'clockwise' : 'counterclockwise'}</p>
      <p>Top card: <strong>{game.topCard.color ?? 'Wild'} {top}</strong></p>
      <p role="status">
        {game.phase === 'challenge' && game.challengeDeadline !== null
          ? <>{challengePlayer ? label(challengePlayer.id) : 'Player'}: accept four or challenge. About <span className="game-timer">{Math.max(0, Math.ceil((game.challengeDeadline - now) / 1000))} seconds</span> left.</>
          : game.phase === 'opening'
            ? `${current ? label(current.id) : 'Player'} chooses the opening Wild color.`
            : game.phase === 'draw-choice'
              ? `${current ? label(current.id) : 'Player'} may play the drawn card or keep it.`
              : `${current ? label(current.id) : 'Player'}’s turn`}
      </p>
      {game.lastCardPlayerId && <p>{label(game.lastCardPlayerId)} has one card. The catch window is still open.</p>}
    </div>
    <div className="board-players">
      {game.players.map((player, index) => <div key={player.id} className={index === game.current ? 'active-player' : ''}>
        <strong>{label(player.id)}</strong> <span>· {game.counts[player.id]} cards · {game.scores[player.id] ?? 0} points · {game.dqPlayerIds.includes(player.id) ? 'DQ' : player.connected ? 'Connected' : 'Disconnected'}</span>
      </div>)}
    </div>
    <button type="button" className="button button-secondary" onClick={onEnd}><Square aria-hidden="true" />End game</button>
  </section>
}
