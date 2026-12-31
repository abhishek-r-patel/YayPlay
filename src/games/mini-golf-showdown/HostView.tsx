import type { GenericPublicState } from '../adapter'
import { useSecondsLeft } from '../useSecondsLeft'
import CourseView, { type GolfData } from './CourseView'
import { COURSES } from './courses'

export default function MiniGolfHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as GolfData
  const seconds = useSecondsLeft(data.remainingMs)
  const golfer = game.players[data.current]?.name ?? 'Player'
  const status = game.phase === 'finished'
    ? 'Final scorecard'
    : data.stage === 'aim'
      ? `${golfer} is aiming · ${seconds}s`
      : data.stage === 'rolling' ? 'Ball rolling…' : 'Hole complete'

  return (
    <section className="generic-game-host" aria-label="Mini-Golf course">
      <div className="generic-game-header">
        <h2>Hole {data.hole + 1} of {data.holeCount} · {COURSES[data.hole]!.name}</h2>
        <p className="generic-status">{status}</p>
      </div>
      <CourseView game={game} />
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      <div className="golf-card">
        <table>
          <caption>Scorecard (fewest strokes wins)</caption>
          <thead>
            <tr>
              <th scope="col">Player</th>
              {data.golfers[0]!.card.map((_, hole) => <th key={hole} scope="col">{hole + 1}</th>)}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.golfers.map((entry, index) => (
              <tr key={entry.id}>
                <th scope="row">{game.players[index]!.name}{entry.holed && game.phase === 'playing' ? ' ✓' : ''}</th>
                {entry.card.map((strokes, hole) => <td key={hole}>{strokes || '–'}</td>)}
                <td><strong>{entry.card.reduce((sum, strokes) => sum + strokes, 0)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
