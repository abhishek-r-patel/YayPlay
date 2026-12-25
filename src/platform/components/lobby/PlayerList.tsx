import type { Member } from '../../types/room'

export function PlayerList({ members }: { members: Member[] }) {
  if (!members.length) return <p className="empty-players">Waiting for the first player to join…</p>
  return <div className="player-list">{members.map((member) => <div className="player-chip" key={member.id}>
    <span className="avatar" style={{ backgroundColor: member.color }} aria-hidden="true">{member.name.slice(0, 1).toUpperCase()}</span>
    <span><strong>{member.name}</strong><small>{member.role === 'spectator' ? 'Spectator' : member.connected ? 'Connected' : 'Disconnected'}</small></span>
  </div>)}</div>
}
