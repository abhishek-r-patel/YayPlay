import type { RoomStanding } from '../../types/room'

export function RoomStandings({ standings }: { standings: RoomStanding[] }) {
  if (standings.length === 0) return null
  const ordered = [...standings].sort((left, right) => right.wins - left.wins || left.name.localeCompare(right.name))
  const sameName = new Map<string, number>()
  for (const entry of ordered) sameName.set(entry.name, (sameName.get(entry.name) ?? 0) + 1)
  const occurrence = new Map<string, number>()
  let previousWins: number | null = null
  let rank = 0
  return <section className="room-standings" aria-labelledby="room-standings-title">
    <div className="section-heading">
      <div><span className="eyebrow">THIS ROOM</span><h2 id="room-standings-title">Room wins</h2></div>
      <p>Guests and duplicate names stay distinct. Closing the room clears this list.</p>
    </div>
    <ol>
      {ordered.map((entry) => {
        const sameNameCount = sameName.get(entry.name) ?? 0
        const seat = (occurrence.get(entry.name) ?? 0) + 1
        occurrence.set(entry.name, seat)
        if (entry.wins !== previousWins) rank += 1
        previousWins = entry.wins
        return <li key={entry.id}>
          <span className="standing-rank">{entry.wins === 0 ? 'Unranked' : `Rank ${rank}`}</span>
          <span className="avatar" style={{ backgroundColor: entry.color }} aria-hidden="true">
            {entry.name.slice(0, 1).toUpperCase()}
          </span>
          <strong aria-label={sameNameCount > 1 ? `${entry.name}, player ${seat}` : entry.name}>
            {entry.name}{sameNameCount > 1 && <small> · Player {seat}</small>}
          </strong>
          <span>{entry.wins} {entry.wins === 1 ? 'win' : 'wins'}</span>
        </li>
      })}
    </ol>
  </section>
}
