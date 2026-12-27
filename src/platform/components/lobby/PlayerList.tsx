import type { Member } from '../../types/room'

export function PlayerList({ members }: { members: Member[] }) {
  const players = members.filter((member) => member.role === 'player')
  const watching = members.filter((member) => member.role === 'spectator')
  const group = (entries: Member[], title: string, empty: string) => <section className="member-group" aria-label={title}>
    <h3>{title}<span>{entries.length}</span></h3>
    {entries.length === 0 ? <p className="empty-players">{empty}</p> :
      <ul className="player-list">
      {entries.map((member) => <li className="player-chip" key={member.id}>
      <span className="avatar" style={{ backgroundColor: member.color }} aria-hidden="true">
        {member.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="player-details">
        <strong>{member.name}</strong>
        <small>{member.role === 'spectator'
          ? member.requestedRole === 'player' ? 'Waiting for a seat' : 'Spectator'
          : 'Player'}</small>
      </span>
      <span className={`presence ${member.connected ? 'presence-online' : 'presence-offline'}`}>
        {member.connected ? 'Connected' : 'Disconnected'}
      </span>
      </li>)}
    </ul>}
  </section>
  return <div className="member-groups">
    {group(players, 'Players', 'Waiting for connected players…')}
    {group(watching, 'Watching', 'No spectators or queued players yet.')}
  </div>
}
