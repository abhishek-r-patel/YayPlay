import { useEffect, useState } from 'react'
import type { ClientState } from '../lib/clientState'
import { RoomStandings } from './lobby/RoomStandings'
import { CardFace } from '../../games/yuno/CardFace'
import { cardName } from '../../games/yuno/cardArt'

export function PublicBoard({ state }: { state: ClientState }) {
  const game = state.game
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  if (!game) return <section className="public-board lobby-board">
    <span className="eyebrow">WAITING IN THE LOBBY</span>
    <h1>Yuno room</h1>
    <p>Players: {state.members.filter((member) => member.role === 'player').length} · Watching: {state.members.filter((member) => member.role === 'spectator').length}</p>
    <div className="public-roster">
      {state.members.filter((member) => !member.displayOnly).map((member) => <span key={member.id}>
        <i style={{ backgroundColor: member.color }} aria-hidden="true" />{member.name}
        <small>{member.role === 'player' ? 'Player' : member.requestedRole === 'player' ? 'Waiting' : 'Watching'}</small>
      </span>)}
    </div>
    <RoomStandings standings={state.standings} />
  </section>
  const current = game.players[game.current]
  const winner = game.players.find((player) => player.id === game.winnerId)
  const roundWinner = game.players.find((player) => player.id === game.roundWinnerId)
  return <section className="public-board">
    <span className="eyebrow">PUBLIC BOARD · YUNO</span>
    {game.phase === 'round-ended' ? <>
      <h1>{roundWinner?.name ?? 'Player'} wins round {game.round}</h1>
      <p>{roundWinner?.name ?? 'Player'} earns {game.roundPoints} points.</p>
      <RoomStandings standings={state.standings} />
    </> : game.phase === 'finished' ? <>
      <h1>{game.walkover
        ? `${winner?.name ?? 'Player'} wins by walkover`
        : winner ? `${winner.name} reaches 500 points!` : 'The game ended without a winner'}</h1>
      <RoomStandings standings={state.standings} />
    </> : <>
      <h1>{current?.name ?? 'Player'}’s turn</h1>
      <div className="public-card" role="img" aria-label={`Top card: ${cardName(game.topCard)}`}>
        <CardFace card={game.topCard} />
      </div>
      <p>Active color: <strong>{game.activeColor}</strong></p>
      <p className="public-direction">{game.direction === 1 ? 'Clockwise' : 'Counter-clockwise'} · {game.drawCount} cards in the draw pile</p>
      {game.phase === 'challenge' && game.challengeDeadline !== null
        ? <p className="game-timer" role="timer">Wild Draw Four decision: {Math.max(0, Math.ceil((game.challengeDeadline - now) / 1000))} seconds</p>
        : game.turnDeadline !== null
          ? <p className="game-timer" role="timer">Turn time: {Math.max(0, Math.ceil((game.turnDeadline - now) / 1000))} seconds</p>
          : null}
      <div className="public-roster">
        {game.players.map((player) => <span key={player.id}>
          <i style={{ backgroundColor: player.color }} aria-hidden="true" />{player.name}
          <small>{game.counts[player.id]} cards · {player.connected ? 'Connected' : 'Disconnected'}</small>
        </span>)}
      </div>
    </>}
  </section>
}
