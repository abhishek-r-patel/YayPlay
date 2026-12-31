import type { GenericPublicState } from '../adapter'
import { useSecondsLeft } from '../useSecondsLeft'
import { unpackStrokes, type PackedStroke } from './drawing'
import type { DoodleStage } from './logic'
import Sketch from './Sketch'

export type DoodleData = {
  stage: DoodleStage
  turn: number
  totalTurns: number
  artistId: string
  mask: string
  strokes: PackedStroke[]
  scores: number[]
  guessedIds: string[]
  wrong: { name: string; text: string }[]
  artistPoints: number
  remainingMs: number
  notice: string
}

/** Shows the word as spaced blanks and reads it out as a letter count. */
export function Mask({ mask }: { mask: string }) {
  const letters = mask.replace(/[^a-z_]/gi, '').length
  return (
    <p className="doodle-mask" aria-label={`${letters} letters: ${mask}`}>
      {mask}
    </p>
  )
}

export default function DoodleDashHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as DoodleData
  const seconds = useSecondsLeft(data.remainingMs)
  const status = game.phase === 'finished'
    ? 'Final scores'
    : data.stage === 'choose'
      ? `Choosing a word · ${seconds}s`
      : data.stage === 'draw' ? `Guess now · ${seconds}s` : 'Time to see the word'

  return (
    <section className="generic-game-host" aria-label="Doodle Dash easel">
      <div className="generic-game-header">
        <h2>Drawing {data.turn + 1} of {data.totalTurns}</h2>
        <p className="generic-status">{status}</p>
      </div>
      {data.stage === 'draw' || data.stage === 'reveal' ? <Mask mask={data.mask} /> : null}
      <Sketch strokes={unpackStrokes(data.strokes)} />
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {data.stage === 'draw' && data.wrong.length > 0 ? (
        <ul className="doodle-guesses" aria-label="Recent guesses">
          {data.wrong.map((guess, i) => (
            <li key={i}><strong>{guess.name}</strong> {guess.text}</li>
          ))}
        </ul>
      ) : null}
      <ul className="doodle-scores" aria-label="Scores">
        {game.players.map((player, i) => (
          <li key={player.id}>
            <strong>{player.name}</strong> {data.scores[i]}
            <small>
              {player.id === data.artistId
                ? data.stage === 'reveal' ? ` · drew +${data.artistPoints}` : ' · drawing'
                : data.guessedIds.includes(player.id) ? ' · got it ✓' : ''}
            </small>
          </li>
        ))}
      </ul>
    </section>
  )
}
