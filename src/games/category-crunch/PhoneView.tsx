import { useEffect, useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import type { CrunchPrompt } from './logic'

export default function CategoryCrunchPhoneView({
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
  const [answer, setAnswer] = useState('')
  const data = game.data as {
    stage: 'answering' | 'review' | 'reveal'; round: number; totalRounds: number
    prompt: CrunchPrompt; answeredIds: string[]; scores: Record<string, number>; notice: string | null
  }
  const done = data.answeredIds.includes(playerId)

  useEffect(() => {
    setAnswer('')
  }, [data.round])

  return (
    <PhonePad label="Category Crunch controls" title={`Round ${data.round} of ${data.totalRounds}`} info={`${data.scores[playerId] ?? 0} points`}>
      {data.stage === 'answering' && !done ? (
        <form className="wr-form" onSubmit={(e) => { e.preventDefault(); if (answer.trim()) { onAction({ type: 'submit', answer: answer.trim() }); setAnswer('') } }}>
          <input type="text" maxLength={40} value={answer} placeholder={`Starts with ${data.prompt.letter}…`} aria-label="Your answer" autoComplete="off"
            disabled={disabled} onChange={(e) => setAnswer(e.target.value)} />
          <button type="submit" className="button button-primary" disabled={disabled || !answer.trim()}>Send</button>
        </form>
      ) : null}
      <div className="word-prompt">
        <span className="wr-letter-badge">{data.prompt.letter}</span>
        <h3>{data.prompt.category}</h3>
        <p>{data.stage === 'review' ? 'The host is checking words…' : done ? 'Locked in! Waiting for the others…' : data.notice}</p>
      </div>
    </PhonePad>
  )
}
