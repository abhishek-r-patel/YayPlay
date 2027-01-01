import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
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
    <PhonePad label="Colour Clash controls" title={`Round ${data.round} of ${data.totalRounds}`} info={`${data.scores[playerId] ?? 0} points`}
      notice={answered ? 'Locked in! Waiting for the others…' : 'What colour is the INK on the TV?'}>
      <div className="cc-tile-grid">
        {options.map((c) => (
          <button key={c.id} type="button" className="cc-tile-btn" style={{ background: c.hex }} disabled={disabled || answered}
            onClick={() => onAction({ type: 'answer', choice: c.id })}>
            <span aria-hidden="true">{c.shape}</span>
            <strong>{c.label}</strong>
          </button>
        ))}
      </div>
    </PhonePad>
  )
}
