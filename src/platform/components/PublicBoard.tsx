import { lazy, Suspense } from 'react'
import { GenericHostView } from '../../games/adapterViews'
import type { ClientState } from '../lib/clientState'
import { RoomStandings } from './lobby/RoomStandings'
import { PlayerAvatar } from './lobby/PlayerAvatar'

const HostView = lazy(() => import('../../games/yuno/HostView'))

export function PublicBoard({ state, roomCode }: { state: ClientState; roomCode?: string }) {
  if (state.genericGame) {
    return <section className="public-board public-board-game">
      <GenericHostView game={state.genericGame} />
      {state.genericGame.phase === 'finished' ? <RoomStandings standings={state.standings} /> : null}
    </section>
  }
  const game = state.game
  if (!game) return <section className="public-board lobby-board">
    <span className="eyebrow">WAITING IN THE LOBBY</span>
    <h1>YayPlay room</h1>
    <p>Players: {state.members.filter((member) => member.role === 'player').length} · Watching: {state.members.filter((member) => member.role === 'spectator').length}</p>
    <div className="public-roster">
      {state.members.filter((member) => !member.displayOnly).map((member) => <span key={member.id}>
        <PlayerAvatar avatarId={member.avatarId} color={member.color} name={member.name}
          className="public-member-avatar" />{member.name}
        <small>{member.role === 'player' ? 'Player' : member.requestedRole === 'player' ? 'Waiting' : 'Watching'}</small>
      </span>)}
    </div>
    <RoomStandings standings={state.standings} />
  </section>
  const winner = game.players.find((player) => player.id === game.winnerId)
  const roundWinner = game.players.find((player) => player.id === game.roundWinnerId)
  return <section className="public-board public-board-game">
    <span className="eyebrow">PUBLIC BOARD · yUno</span>
    {game.phase === 'round-ended' ? <>
      <h1>{roundWinner?.name ?? 'Player'} wins round {game.round}</h1>
      <p>{roundWinner?.name ?? 'Player'} earns {game.roundPoints} points.</p>
      <RoomStandings standings={state.standings} />
    </> : game.phase === 'finished' ? <>
      <h1>{game.walkover
        ? `${winner?.name ?? 'Player'} wins by walkover`
        : winner ? `${winner.name} reaches 500 points!` : 'The game ended without a winner'}</h1>
      <RoomStandings standings={state.standings} />
    </> : <Suspense fallback={<p role="status">Loading the public board…</p>}>
      <HostView game={game} showControls={false} showThemeControl={false} roomCode={roomCode} onEnd={() => {}} onBackToLobby={() => {}} />
    </Suspense>}
  </section>
}
