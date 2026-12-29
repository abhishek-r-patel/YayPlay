import type { GenericPublicState } from '../adapter'
import { CLASH_COLORS } from './logic'
import type { ClashPrompt } from './logic'

export default function ColourClashPhoneView({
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
    prompt: ClashPrompt; answeredIds: string[]; scores: Record<string, number>; notice: string | null
  }
  const answered = data.answeredIds.includes(playerId)
  const options = CLASH_COLORS.slice(0, data.prompt.optionCount)

  return (
    <section className="generic-phone-pad" aria-label="Colour Clash controls">
      <div className="generic-phone-head">
        <strong>Round {data.round}/{data.totalRounds}</strong>
        <span>{data.scores[playerId] ?? 0} pts</span>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {data.stage === 'question' ? (
        <>
          <div className="cc-tile-grid">
            {options.map((c) => (
              <button
                key={c.id}
                type="button"
                className="cc-tile-btn"
                style={{ background: c.hex }}
                disabled={disabled || answered}
                onClick={() => onAction({ type: 'answer', choice: c.id })}
              >
                <span>{c.shape}</span>
                <strong>{c.label}</strong>
              </button>
            ))}
          </div>
          {answered ? <p className="generic-status">Locked in! Waiting for others…</p> : null}
        </>
      ) : game.phase === 'playing' ? (
        <button type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'next-round' })}>
          Next round
        </button>
      ) : null}
    </section>
  )
}
