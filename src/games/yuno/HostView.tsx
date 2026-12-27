import { useEffect, useState } from 'react'
import { ArrowLeft, Clock3, Play, Square, Trophy } from 'lucide-react'
import { TableScene } from '../../platform/components/three/TableScene'
import type { PublicGame } from './types'
import { TARGET_SCORE } from './types'

type Props = {
  game: PublicGame
  connected?: boolean
  transitioning?: boolean
  onEnd: () => void
  onBackToLobby: () => void
  onNextRound?: () => void
}

export default function HostView({ game, connected = true, transitioning = false, onEnd, onBackToLobby, onNextRound }: Props) {
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (game.phase !== 'challenge' && game.turnDeadline === null) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [game.phase, game.challengeDeadline, game.turnDeadline])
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
  const deadline = game.phase === 'challenge' ? game.challengeDeadline : game.turnDeadline
  const secondsLeft = typeof deadline === 'number' && Number.isFinite(deadline)
    ? Math.max(0, Math.ceil((deadline - now) / 1000))
    : null
  if (game.phase === 'round-ended' || game.phase === 'finished') {
    return <section className="host-game">
      <div className="podium">
        <Trophy className="podium-trophy" aria-hidden="true" />
        <span className="eyebrow">{game.phase === 'finished' ? 'FINAL STANDINGS' : `ROUND ${game.round} COMPLETE`}</span>
        <h1 className="podium-title">{game.walkover
          ? `${winner ? label(winner.id) : 'Player'} wins by walkover`
          : !winner && game.phase === 'finished'
            ? 'The game ended without a winner'
            : game.phase === 'finished'
            ? `${winner ? label(winner.id) : 'Player'} reaches ${TARGET_SCORE}!`
            : `${roundWinner ? label(roundWinner.id) : 'Player'} wins the round!`}</h1>
        <p className="podium-subtitle">{game.phase === 'finished'
          ? `First to ${TARGET_SCORE} points wins the match.`
          : !game.walkover && roundWinner
            ? `${label(roundWinner.id)} earns ${game.roundPoints} points.`
            : 'The round has ended.'}</p>
        <section className="round-standings" aria-label="Current match standings">
          <ol>{scoreOrder.map((player, index) => {
            if (index > 0 && game.scores[player.id] !== game.scores[scoreOrder[index - 1]!.id]) position = index + 1
            return <li key={player.id}>
              <span className={`result-rank rank-${position}`}>{position}</span>
              <span className="avatar" style={{ backgroundColor: player.color }} aria-hidden="true">
                {player.name.slice(0, 1).toUpperCase()}
              </span>
              <strong>{label(player.id)}</strong>
              <span>{game.scores[player.id] ?? 0} <small>pts</small></span>
            </li>
          })}</ol>
        </section>
        {game.dqPlayerIds.length > 0 && <p>DQ: {game.dqPlayerIds.map((id) => label(id)).join(', ')}</p>}
        <div className="podium-actions">
          {game.phase === 'round-ended'
            ? <button type="button" className="button button-primary" disabled={!connected || transitioning || !onNextRound} onClick={onNextRound}><Play aria-hidden="true" />{transitioning ? 'Starting…' : 'Next round'}</button>
            : <button type="button" className="button button-primary" disabled={!connected || transitioning} onClick={onBackToLobby}><ArrowLeft aria-hidden="true" />Back to lobby</button>}
        </div>
      </div>
    </section>
  }
  return <section className="host-game">
    {secondsLeft !== null && <div className={`turn-countdown ${secondsLeft <= 5 ? 'turn-countdown-urgent' : ''}`}
      role="timer" aria-label={`${game.phase === 'challenge' ? 'Decision' : 'Turn'} time remaining`}>
      <Clock3 aria-hidden="true" />
      <span>{game.phase === 'challenge' ? 'DECISION ENDS IN' : 'TURN ENDS IN'}</span>
      <strong>{secondsLeft}</strong>
      <span>SEC</span>
    </div>}
    {failed && <p role="alert" className="notice">3D is unavailable. Showing the accessible 2D board instead.</p>}
    {!failed && <div key={game.topCard.id} className={['draw2', 'wild4', 'reverse'].includes(game.topCard.kind) ? 'table-impact' : ''}>
      <TableScene game={game} onFailure={() => setFailed(true)} />
    </div>}
    <div className="board-summary">
      <p>Round {game.round} · First to {TARGET_SCORE} points · Active color: <strong>{game.activeColor}</strong> · {game.direction === 1 ? 'clockwise' : 'counterclockwise'}</p>
      <p>Top card: <strong>{game.topCard.color ?? 'Wild'} {top}</strong></p>
      <p role="status">
        {game.phase === 'challenge' && secondsLeft !== null
          ? <>{challengePlayer ? label(challengePlayer.id) : 'Player'}: accept four or challenge.</>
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
    {!connected && <p className="notice" role="status">Reconnect the host before changing the game.</p>}
    <button type="button" className="button button-secondary" disabled={!connected || transitioning} onClick={onEnd}><Square aria-hidden="true" />End game</button>
  </section>
}
