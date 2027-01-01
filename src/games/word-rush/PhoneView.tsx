import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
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
    <PhonePad label="Word Rush controls" title={`Round ${data.round} of ${data.totalRounds}`} info={`${data.scores[playerId] ?? 0} points`}>
      {data.stage === 'typing' && !done ? (
        <form onSubmit={(e) => { e.preventDefault(); submit() }} className="wr-form">
          <input type="text" maxLength={32} value={word} placeholder={`Starts with ${data.prompt.letter}…`} aria-label="Your word" autoComplete="off"
            disabled={disabled} onChange={(e) => setWord(e.target.value)} />
          <button type="submit" className="button button-primary" disabled={disabled || !word.trim()}>Add</button>
        </form>
      ) : null}
      <div className="word-prompt">
        <span className="wr-letter-badge">{data.prompt.letter}</span>
        <h3>{data.prompt.category}</h3>
        <p>{data.stage === 'review' ? 'The host is checking words…' : `You have sent ${data.wordCounts[playerId] ?? 0} words`}</p>
      </div>
      {data.stage === 'typing' ? (
        <button type="button" className="button button-secondary big-action" disabled={disabled || done} onClick={() => onAction({ type: 'finish-round' })}>
          {done ? 'Waiting for the others…' : 'I’m done'}
        </button>
      ) : null}
    </PhonePad>
  )
}
