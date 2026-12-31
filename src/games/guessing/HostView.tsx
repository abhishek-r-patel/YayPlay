import type { ReactNode } from 'react'
import type { GenericPublicState } from '../adapter'
import { useSecondsLeft } from '../useSecondsLeft'
import type { GuessStage } from './logic'

export type GuessData = {
  stage: GuessStage
  turn: number
  totalTurns: number
  artistId: string
  mask: string
  art: unknown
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
    <p className="guess-mask" aria-label={`${letters} letters: ${mask}`}>
      {mask}
    </p>
  )
}

type Props = {
  game: GenericPublicState
  label: string
  /** As in "Drawing 1 of 3". */
  heading: string
  picture: ReactNode
}

export default function GuessingHostView({ game, label, heading, picture }: Props) {
  const data = game.data as GuessData
  const seconds = useSecondsLeft(data.remainingMs)
  const status = game.phase === 'finished'
    ? 'Final scores'
    : data.stage === 'choose'
      ? `Choosing a word · ${seconds}s`
      : data.stage === 'make' ? `Guess now · ${seconds}s` : 'Time to see the word'

  return (
    <section className="generic-game-host" aria-label={label}>
      <div className="generic-game-header">
        <h2>{heading} {data.turn + 1} of {data.totalTurns}</h2>
        <p className="generic-status">{status}</p>
      </div>
      {data.stage === 'make' || data.stage === 'reveal' ? <Mask mask={data.mask} /> : null}
      {picture}
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {data.stage === 'make' && data.wrong.length > 0 ? (
        <ul className="guess-list" aria-label="Recent guesses">
          {data.wrong.map((guess, i) => (
            <li key={i}><strong>{guess.name}</strong> {guess.text}</li>
          ))}
        </ul>
      ) : null}
      <ul className="guess-list" aria-label="Scores">
        {game.players.map((player, i) => (
          <li key={player.id}>
            <strong>{player.name}</strong> {data.scores[i]}
            <small>
              {player.id === data.artistId
                ? data.stage === 'reveal' ? ` · artist +${data.artistPoints}` : ' · artist'
                : data.guessedIds.includes(player.id) ? ' · got it ✓' : ''}
            </small>
          </li>
        ))}
      </ul>
    </section>
  )
}
