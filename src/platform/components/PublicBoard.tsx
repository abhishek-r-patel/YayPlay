import { lazy, Suspense } from 'react'
import { GenericHostView } from '../../games/adapterViews'
import type { ClientState } from '../lib/clientState'
import { RoomStandings } from './lobby/RoomStandings'
import { PlayerAvatar } from './lobby/PlayerAvatar'

const HostView = lazy(() => import('../../games/yuno/HostView'))

export function PublicBoard({ state }: { state: ClientState }) {
  if (state.genericGame) return <GenericHostView game={state.genericGame} standings={state.standings} />
  const game = state.game
  if (!game) return <section className="public-board lobby-board">
    <span className="eyebrow">WAITING IN THE LOBBY</span>
    <h1>The game starts soon</h1>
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
  return <Suspense fallback={<p role="status">Loading the public board…</p>}>
    <HostView game={game} showControls={false} showThemeControl={false} onEnd={() => {}} onBackToLobby={() => {}} />
  </Suspense>
}
