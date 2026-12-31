import { useState, type FormEvent } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { useSecondsLeft } from '../useSecondsLeft'
import DrawingPad from './DrawingPad'
import { unpackStrokes } from './drawing'
import { Mask, type DoodleData } from './HostView'
import { MAX_GUESS_LENGTH } from './logic'
import Sketch from './Sketch'

type Props = {
  game: GenericPublicState
  privateState: GenericPrivateState | null
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}

type Secret = { turn: number; choices: string[]; word: string; close: boolean }

function GuessBox({ turn, disabled, onAction }: { turn: number; disabled: boolean; onAction: Props['onAction'] }) {
  const [text, setText] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    onAction({ type: 'guess', turn, text })
    setText('')
  }
  return (
    <form className="doodle-guess" onSubmit={submit}>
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

export default function DoodleDashPhoneView({ game, privateState, playerId, disabled, onAction }: Props) {
  const data = game.data as DoodleData
  const seconds = useSecondsLeft(data.remainingMs)
  // Private data from an earlier turn must not be shown.
  const secret = privateState && (privateState.data as Secret).turn === data.turn ? (privateState.data as Secret) : null
  const isArtist = data.artistId === playerId
  const me = game.players.findIndex((player) => player.id === playerId)
  const timed = data.stage === 'choose' || data.stage === 'draw'

  let body
  if (game.phase === 'finished') {
    body = <p>Game over. You scored {data.scores[me] ?? 0}.</p>
  } else if (isArtist && data.stage === 'choose') {
    body = (
      <>
        <p>Pick a word to draw.</p>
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
  } else if (isArtist && data.stage === 'draw') {
    body = (
      <>
        <p>Draw <strong>{secret?.word}</strong>. No letters or numbers!</p>
        <DrawingPad
          key={data.turn}
          initial={unpackStrokes(data.strokes)}
          onSend={(ops) => onAction({ type: 'draw', turn: data.turn, ops })}
        />
      </>
    )
  } else if (data.stage === 'choose') {
    body = <p>The artist is choosing a word.</p>
  } else {
    const gotIt = data.guessedIds.includes(playerId)
    body = (
      <>
        <Mask mask={data.mask} />
        <Sketch strokes={unpackStrokes(data.strokes)} />
        {data.stage !== 'draw' ? null : gotIt ? (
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
    <section className="generic-phone-pad" aria-label="Doodle Dash controller">
      <div className="generic-phone-head">
        <h2>Drawing {data.turn + 1} of {data.totalTurns}</h2>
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
