import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'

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

  return (
    <PhonePad label="Quiz Show buzzer" title={`Question ${data.round} of ${data.totalRounds}`} info={`${data.scores[playerId] ?? 0} points`}
      notice={answered ? 'Locked in! Waiting for the others…' : null}>
      <p className="pad-question">{data.prompt}</p>
      <div className="cc-tile-grid">
        {data.options.map((opt, idx) => (
          <button key={idx} type="button" className={`cc-tile-btn answer-${idx}`} disabled={disabled || answered}
            onClick={() => onAction({ type: 'answer', choice: idx })}>
            <strong>{String.fromCharCode(65 + idx)}</strong>
            <span>{opt}</span>
          </button>
        ))}
      </div>
    </PhonePad>
  )
}
