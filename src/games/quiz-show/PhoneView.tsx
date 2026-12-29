import type { GenericPublicState } from '../adapter'

export default function QuizPhoneView({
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
  const data = game.data as {
    stage: 'question' | 'reveal'; round: number; totalRounds: number
    prompt: string; options: string[]; answeredIds: string[]; scores: Record<string, number>; notice: string | null
  }
  const answered = data.answeredIds.includes(playerId)
  const hexes = ['#d4474d', '#1f5796', '#1e6d61', '#d9a441']

  return (
    <section className="generic-phone-pad" aria-label="Quiz Show buzzer">
      <div className="generic-phone-head">
        <strong>Q{data.round}/{data.totalRounds}</strong>
        <span>{data.scores[playerId] ?? 0} pts</span>
      </div>
      <p className="generic-notice">{data.prompt}</p>
      {data.stage === 'question' ? (
        <div className="cc-tile-grid">
          {data.options.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              className="cc-tile-btn"
              style={{ background: hexes[idx] }}
              disabled={disabled || answered}
              onClick={() => onAction({ type: 'answer', choice: idx })}
            >
              <strong>{String.fromCharCode(65 + idx)}</strong>
              <span>{opt}</span>
            </button>
          ))}
        </div>
      ) : game.phase === 'playing' ? (
        <button type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'next-round' })}>
          Next question
        </button>
      ) : null}
      {data.notice ? <p className="generic-status">{data.notice}</p> : null}
    </section>
  )
}
