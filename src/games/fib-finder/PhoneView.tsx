import { useState } from 'react'
import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'

export default function FibPhoneView({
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
  const [fib, setFib] = useState('')
  const data = game.data as {
    stage: 'writing' | 'voting' | 'reveal'; round: number; totalRounds: number
    question: string; submittedIds: string[]; choices: Array<{ id: string; text: string }>
    scores: Record<string, number>; notice: string | null
  }
  const done = data.submittedIds.includes(playerId)

  return (
    <PhonePad label="Fib Finder controls" title={`Round ${data.round} of ${data.totalRounds}`} info={`${data.scores[playerId] ?? 0} points`}>
      {data.stage === 'writing' && !done ? (
        <form onSubmit={(e) => { e.preventDefault(); if (fib.trim()) { onAction({ type: 'submit-fib', text: fib.trim() }); setFib('') } }} className="wr-form">
          <input type="text" value={fib} maxLength={60} placeholder="Write a sneaky fib…" aria-label="Your fib" autoComplete="off"
            disabled={disabled} onChange={(e) => setFib(e.target.value)} />
          <button type="submit" className="button button-primary" disabled={disabled || !fib.trim()}>Send</button>
        </form>
      ) : null}
      <p className="pad-question">{data.question}</p>
      {data.stage === 'voting' && !done ? (
        <div className="fill-list" role="group" aria-label="Which one is true?">
          {data.choices.map((c) => (
            <button key={c.id} type="button" className="button button-secondary" disabled={disabled} onClick={() => onAction({ type: 'vote', choiceId: c.id })}>{c.text}</button>
          ))}
        </div>
      ) : (
        <p className="pad-message">{done ? 'Locked in! Waiting for the others…' : 'Make up a wrong answer that sounds true.'}</p>
      )}
    </PhonePad>
  )
}
