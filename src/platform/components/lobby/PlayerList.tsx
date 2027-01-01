import { UserX } from 'lucide-react'
import type { Member } from '../../types/room'
import { PlayerAvatar } from './PlayerAvatar'

export function PlayerList({
  members,
  hostUserId,
  disabled,
  onKick,
}: {
  members: Member[]
  hostUserId?: string
  disabled?: boolean
  onKick?: (member: Member) => void
}) {
  const players = members.filter((member) => member.role === 'player')
  const watching = members.filter((member) => member.role === 'spectator')
  const group = (entries: Member[], title: string, empty: string) => <section className="member-group" aria-label={title}>
    <h3>{title}<span>{entries.length}</span></h3>
    {entries.length === 0 ? <p className="empty-players">{empty}</p> :
      <ul className="player-list">
      {entries.map((member) => <li className="player-chip" key={member.id}>
      <PlayerAvatar avatarId={member.avatarId} color={member.color} name={member.name} />
      <span className="player-details">
        <strong>{member.name}</strong>
        <small>{member.displayOnly
          ? 'TV screen'
          : member.role === 'spectator'
            ? member.requestedRole === 'player' ? 'Waiting for a place' : 'Just watching'
            : 'Player'}</small>
      </span>
      <span className={`presence ${member.connected ? 'presence-online' : 'presence-offline'}`}
        role="img" aria-label={member.connected ? 'Connected' : 'Disconnected'}>{member.connected ? null : 'Away'}</span>
      {onKick && member.id !== hostUserId && (
        <button
          type="button"
          className="button button-quiet player-kick-btn"
          disabled={disabled}
          aria-label={`Remove ${member.name}`}
          onClick={() => onKick(member)}
        >
          <UserX aria-hidden="true" />
        </button>
      )}
      </li>)}
    </ul>}
  </section>
  return <div className="member-groups">
    {group(players, 'Players', 'Waiting for connected players…')}
    {group(watching, 'Watching', 'Nobody is watching yet.')}
  </div>
}
