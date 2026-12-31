import { useEffect, useState } from 'react'
import type { GenericPublicState } from '../adapter'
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
  const winner = game.players.find((p) => p.id === game.winnerId)

  useEffect(() => {
    setAnswer('')
  }, [data.round])

  return (
    <section className="generic-phone-pad" aria-label="Category Crunch controls">
      <div className="generic-phone-head">
        <strong>{data.prompt.category} ({data.prompt.letter})</strong>
        <span>{data.scores[playerId] ?? 0} pts</span>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {game.phase === 'finished' ? (
        <p className="generic-status">{winner ? `${winner.name} wins!` : 'Draw!'}</p>
      ) : data.stage === 'answering' ? (
        done ? <p className="generic-status">Locked in! Waiting for others…</p> : (
          <form className="wr-form" onSubmit={(e) => { e.preventDefault(); if (answer.trim()) { onAction({ type: 'submit', answer: answer.trim() }); setAnswer('') } }}>
            <input type="text" maxLength={40} value={answer} placeholder={`Starts with ${data.prompt.letter}…`} disabled={disabled} onChange={(e) => setAnswer(e.target.value)} />
            <button type="submit" className="btn-primary" disabled={disabled || !answer.trim()}>Submit</button>
          </form>
        )
      ) : data.stage === 'review' ? (
        <p className="generic-status">The host is checking words…</p>
      ) : (
        <button type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'next-round' })}>
          Next round
        </button>
      )}
    </section>
  )
}
