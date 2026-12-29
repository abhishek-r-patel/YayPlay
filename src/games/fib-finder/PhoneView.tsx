import { useState } from 'react'
import type { GenericPublicState } from '../adapter'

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
    <section className="generic-phone-pad" aria-label="Fib Finder controls">
      <div className="generic-phone-head">
        <strong>Round {data.round}/{data.totalRounds}</strong>
        <span>{data.scores[playerId] ?? 0} pts</span>
      </div>
      <p className="generic-notice">{data.question}</p>
      {data.notice ? <p className="generic-status" role="status">{data.notice}</p> : null}
      {data.stage === 'writing' ? (
        done ? <p className="generic-status">Fib submitted! Waiting for others…</p> : (
          <form onSubmit={(e) => { e.preventDefault(); if (fib.trim()) { onAction({ type: 'submit-fib', text: fib.trim() }); setFib('') } }} className="wr-form">
            <input type="text" value={fib} maxLength={60} placeholder="Write a sneaky fib…" disabled={disabled} onChange={(e) => setFib(e.target.value)} />
            <button type="submit" className="btn-primary" disabled={disabled || !fib.trim()}>Submit</button>
          </form>
        )
      ) : data.stage === 'voting' ? (
        done ? <p className="generic-status">Vote locked in! Waiting for others…</p> : (
          <div className="bj-hands-list">
            {data.choices.map((c) => (
              <button key={c.id} type="button" className="btn-secondary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'vote', choiceId: c.id })}>
                {c.text}
              </button>
            ))}
          </div>
        )
      ) : game.phase === 'playing' ? (
        <button type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'next-round' })}>
          Next round
        </button>
      ) : null}
    </section>
  )
}
