import type { ReactNode } from 'react'
import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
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
  const artist = game.players.find((player) => player.id === data.artistId)?.name ?? 'The artist'
  const status = data.stage === 'choose'
    ? `${artist} is choosing a word`
    : data.stage === 'make' ? 'Guess on your phone!' : 'The word was…'

  return (
    <GameStage
      game={game}
      label={label}
      title={`${heading} ${data.turn + 1} of ${data.totalTurns}`}
      status={status}
      notice={data.notice}
      score={(player, i) => {
        const gotIt = data.guessedIds.includes(player.id)
        return {
          value: data.scores[i] ?? 0,
          detail: player.id === data.artistId
            ? data.stage === 'reveal' ? `Artist +${data.artistPoints}` : 'Artist'
            : gotIt ? 'Got it ✓' : undefined,
          active: gotIt,
        }
      }}
    >
      <div className="guess-board">
        {data.stage !== 'choose' && data.mask ? <Mask mask={data.mask} /> : null}
        <div className="guess-picture">{picture}</div>
        {data.stage === 'make' && data.wrong.length > 0 ? (
          <ul className="guess-list" aria-label="Recent guesses">
            {data.wrong.slice(-3).map((guess, i) => <li key={i}><strong>{guess.name}</strong> {guess.text}</li>)}
          </ul>
        ) : null}
      </div>
    </GameStage>
  )
}
