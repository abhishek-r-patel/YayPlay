import { useState, type FormEvent, type ReactNode } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { useSecondsLeft } from '../useSecondsLeft'
import { Mask, type GuessData } from './HostView'
import { MAX_GUESS_LENGTH } from './logic'

export type GuessPhoneProps = {
  game: GenericPublicState
  privateState: GenericPrivateState | null
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}

type Props = GuessPhoneProps & {
  label: string
  /** As in "Drawing 1 of 3". */
  heading: string
  /** As in "Draw". */
  verb: string
  rule: string
  picture: ReactNode
  /** The artist's tool; remounted every turn. */
  pad: ReactNode
}

type Secret = { turn: number; choices: string[]; word: string; close: boolean }

function GuessBox({ turn, disabled, onAction }: { turn: number; disabled: boolean; onAction: GuessPhoneProps['onAction'] }) {
  const [text, setText] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    onAction({ type: 'guess', turn, text })
    setText('')
  }
  return (
    <form className="guess-form" onSubmit={submit}>
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={MAX_GUESS_LENGTH}
        aria-label="Your guess"
        placeholder="Type your guess"
        autoComplete="off"
        autoCapitalize="none"
      />
      <button type="submit" className="button button-primary" disabled={disabled}>Guess</button>
    </form>
  )
}

export default function GuessingPhoneView(
  { game, privateState, playerId, disabled, onAction, label, heading, verb, rule, picture, pad }: Props,
) {
  const data = game.data as GuessData
  const seconds = useSecondsLeft(data.remainingMs)
  // Private data from an earlier turn must not be shown.
  const secret = privateState && (privateState.data as Secret).turn === data.turn ? (privateState.data as Secret) : null
  const isArtist = data.artistId === playerId
  const me = game.players.findIndex((player) => player.id === playerId)
  const timed = data.stage === 'choose' || data.stage === 'make'

  let body
  if (game.phase === 'finished') {
    body = <p>Game over. You scored {data.scores[me] ?? 0}.</p>
  } else if (isArtist && data.stage === 'choose') {
    body = (
      <>
        <p>Pick a word to {verb.toLowerCase()}.</p>
        {secret?.choices.map((word, index) => (
          <button
            key={word}
            type="button"
            className="button button-primary"
            disabled={disabled}
            onClick={() => onAction({ type: 'choose', turn: data.turn, index })}
          >
            {word}
          </button>
        ))}
      </>
    )
  } else if (isArtist && data.stage === 'make') {
    body = (
      <>
        <p>{verb} <strong>{secret?.word}</strong>. {rule}</p>
        {pad}
      </>
    )
  } else if (data.stage === 'choose') {
    body = <p>The artist is choosing a word.</p>
  } else {
    const gotIt = data.guessedIds.includes(playerId)
    body = (
      <>
        <Mask mask={data.mask} />
        {picture}
        {data.stage !== 'make' ? null : gotIt ? (
          <p role="status"><strong>You got it!</strong></p>
        ) : (
          <>
            <GuessBox key={data.turn} turn={data.turn} disabled={disabled} onAction={onAction} />
            {secret?.close ? <p role="status">Very close!</p> : null}
          </>
        )}
      </>
    )
  }

  return (
    <section className="generic-phone-pad" aria-label={label}>
      <div className="generic-phone-head">
        <h2>{heading} {data.turn + 1} of {data.totalTurns}</h2>
        <p>
          Your score {data.scores[me] ?? 0}
          {timed && game.phase !== 'finished' ? <> · <strong role="timer">{seconds}s</strong></> : null}
        </p>
      </div>
      {body}
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
