import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import type { WordPrompt } from './logic'

export default function WordRushPhoneView({
  game,
  playerId,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const [word, setWord] = useState('')
  const data = game.data as {
    stage: 'typing' | 'review' | 'reveal'; round: number; totalRounds: number
    prompt: WordPrompt; wordCounts: Record<string, number>; scores: Record<string, number>; notice: string | null
    doneIds?: string[]
  }
  const done = data.doneIds?.includes(playerId) ?? false

  const submit = () => {
    const trimmed = word.trim()
    if (!trimmed) return
    onAction({ type: 'add-word', word: trimmed })
    setWord('')
  }

  return (
    <section className="generic-phone-pad" aria-label="Word Rush controls">
      <div className="generic-phone-head">
        <strong>{data.prompt.category} ({data.prompt.letter})</strong>
        <span>{data.scores[playerId] ?? 0} pts</span>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {data.stage === 'typing' ? (
        <>
          <form onSubmit={(e) => { e.preventDefault(); submit() }} className="wr-form">
            <input
              type="text"
              maxLength={32}
              value={word}
              placeholder={`Starts with ${data.prompt.letter}…`}
              disabled={disabled}
              onChange={(e) => setWord(e.target.value)}
            />
            <button type="submit" className="btn-primary" disabled={disabled || !word.trim()}>Add</button>
          </form>
          <p className="generic-status">Submitted: {data.wordCounts[playerId] ?? 0} words</p>
          <button type="button" className="btn-secondary" disabled={disabled || done} onClick={() => onAction({ type: 'finish-round' })}>
            {done ? 'Waiting for the others…' : 'I’m done'}
          </button>
        </>
      ) : data.stage === 'reveal' && game.phase === 'playing' ? (
        <button type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'next-round' })}>
          Next round
        </button>
      ) : null}
    </section>
  )
}
