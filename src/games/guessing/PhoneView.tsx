import { useState, type FormEvent, type ReactNode } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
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
  // Private data from an earlier turn must not be shown.
  const secret = privateState && (privateState.data as Secret).turn === data.turn ? (privateState.data as Secret) : null
  const isArtist = data.artistId === playerId
  const me = game.players.findIndex((player) => player.id === playerId)
  const pads = { label, info: `${data.scores[me] ?? 0} points` }

  if (isArtist && data.stage === 'choose') {
    return (
      <PhonePad {...pads} title={`Pick a word to ${verb.toLowerCase()}`}>
        <div className="fill-list">
          {secret?.choices.map((word, index) => (
            <button key={word} type="button" className="button button-primary" disabled={disabled}
              onClick={() => onAction({ type: 'choose', turn: data.turn, index })}>{word}</button>
          ))}
        </div>
      </PhonePad>
    )
  }
  if (isArtist && data.stage === 'make') {
    return (
      <section className="pad has-board maker-pad" aria-label={label}>
        <header className="pad-head"><strong>{verb}: {secret?.word}</strong><span>{rule}</span></header>
        {pad}
      </section>
    )
  }
  if (data.stage === 'choose') {
    return <PhonePad {...pads} title={`${heading} ${data.turn + 1} of ${data.totalTurns}`}><p className="pad-message">The artist is choosing a word…</p></PhonePad>
  }
  const gotIt = data.guessedIds.includes(playerId)
  return (
    <PhonePad {...pads} title={<Mask mask={data.mask} />} board={picture}
      notice={gotIt ? 'You got it!' : secret?.close ? 'Very close!' : data.notice}>
      {data.stage === 'make' && !gotIt && !isArtist ? <GuessBox key={data.turn} turn={data.turn} disabled={disabled} onAction={onAction} /> : null}
    </PhonePad>
  )
}
