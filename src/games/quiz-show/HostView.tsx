import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'

export default function QuizHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    stage: 'question' | 'reveal'; round: number; totalRounds: number
    prompt: string; options: string[]; correctIndex: number | null
    answeredIds: string[]; scores: Record<string, number>; notice: string | null
  }

  return (
    <GameStage
      game={game}
      label="Quiz Show board"
      title={`Quiz Show · Question ${data.round} of ${data.totalRounds}`}
      status={data.stage === 'question' ? `${data.answeredIds.length} of ${game.players.length} answered` : 'The answer is…'}
      notice={data.notice}
      score={(p) => {
        const done = data.stage === 'question' && data.answeredIds.includes(p.id)
        return { value: data.scores[p.id] ?? 0, detail: done ? 'Answered ✓' : undefined, active: done }
      }}
    >
      <div className="big-board">
        <h3 className="big-question">{data.prompt}</h3>
        <div className="quiz-options-grid">
          {data.options.map((opt, idx) => (
            <div key={idx} className={`quiz-opt answer-${idx}${data.correctIndex === idx ? ' is-correct' : data.correctIndex !== null ? ' is-faded' : ''}`}>
              <strong>{String.fromCharCode(65 + idx)}</strong> {opt}{data.correctIndex === idx ? ' ✓' : ''}
            </div>
          ))}
        </div>
      </div>
    </GameStage>
  )
}
