import type { GenericPublicState } from '../adapter'
import { Fit, GameStage } from '../layout'
import CourseView, { type GolfData } from './CourseView'
import { COURSES, COURSE_HEIGHT, COURSE_WIDTH } from './courses'

const total = (card: number[]) => card.reduce((sum, strokes) => sum + strokes, 0)

function Scorecard({ game }: { game: GenericPublicState }) {
  const data = game.data as GolfData
  return (
    <div className="golf-card">
      <table>
        <caption>Scorecard: fewest strokes wins</caption>
        <thead>
          <tr>
            <th scope="col">Hole</th>
            {data.golfers[0]!.card.map((_, hole) => <th key={hole} scope="col">{hole + 1}</th>)}
            <th scope="col">All</th>
          </tr>
        </thead>
        <tbody>
          {data.golfers.map((entry, index) => (
            <tr key={entry.id}>
              <th scope="row">{game.players[index]!.name}</th>
              {entry.card.map((strokes, hole) => <td key={hole}>{strokes || '–'}</td>)}
              <td><strong>{total(entry.card)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function MiniGolfHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as GolfData
  const golfer = game.players[data.current]?.name ?? 'Player'

  return (
    <GameStage
      game={game}
      label="Mini-Golf course"
      title={`Hole ${data.hole + 1} of ${data.holeCount} · ${COURSES[data.hole]!.name}`}
      status={data.stage === 'aim' ? `${golfer} is aiming` : data.stage === 'rolling' ? 'Ball rolling…' : 'Hole complete'}
      notice={data.notice}
      score={(p) => {
        const entry = data.golfers.find((one) => one.id === p.id)
        return {
          value: total(entry?.card ?? []),
          detail: entry?.holed ? `In the hole: ${entry.card[data.hole]} ✓` : `This hole: ${entry?.card[data.hole] ?? 0}`,
        }
      }}
    >
      {game.phase === 'finished' ? <Scorecard game={game} /> : <Fit ratio={COURSE_WIDTH / COURSE_HEIGHT}><CourseView game={game} /></Fit>}
    </GameStage>
  )
}
