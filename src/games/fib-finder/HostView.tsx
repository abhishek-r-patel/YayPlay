import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'

export default function FibHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    stage: 'writing' | 'voting' | 'reveal'; round: number; totalRounds: number
    question: string; submittedIds: string[]; choices: Array<{ id: string; text: string }>
    truth: string | null; scores: Record<string, number>; notice: string | null
  }
  const verb = data.stage === 'writing' ? 'written a fib' : 'voted'

  return (
    <GameStage
      game={game}
      label="Fib Finder board"
      title={`Fib Finder · Round ${data.round} of ${data.totalRounds}`}
      status={data.stage === 'reveal' ? 'Here is the truth' : `${data.submittedIds.length} of ${game.players.length} have ${verb}`}
      notice={data.notice}
      score={(p) => {
        const done = data.stage !== 'reveal' && data.submittedIds.includes(p.id)
        return { value: data.scores[p.id] ?? 0, detail: done ? 'Ready ✓' : undefined, active: done }
      }}
    >
      <div className="big-board">
        <h3 className="big-question">{data.question}</h3>
        {data.choices.length > 0 ? (
          <div className={`quiz-options-grid${data.choices.length > 4 ? ' is-many' : ''}`}>
            {data.choices.map((c) => (
              <div key={c.id} className={`quiz-opt${c.text === data.truth ? ' is-correct' : data.truth ? ' is-faded' : ''}`}>
                {c.text}{c.text === data.truth ? ' ✓' : ''}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </GameStage>
  )
}
