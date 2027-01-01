import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
import WordReviewPanel from '../WordReviewPanel'
import type { ReviewItem } from '../wordReview'
import type { CrunchPrompt } from './logic'

export default function CategoryCrunchHostView({ game, onHostAction }: { game: GenericPublicState; onHostAction?: (action: unknown) => void }) {
  const data = game.data as {
    stage: 'answering' | 'review' | 'reveal'; round: number; totalRounds: number
    prompt: CrunchPrompt; answeredIds: string[]
    reveal: Record<string, string> | null; lastPoints: Record<string, number> | null
    review: ReviewItem[] | null
    scores: Record<string, number>; notice: string | null
  }

  return (
    <GameStage
      game={game}
      label="Category Crunch board"
      title={`Category Crunch · Round ${data.round} of ${data.totalRounds}`}
      status={data.stage === 'answering'
        ? `${data.answeredIds.length} of ${game.players.length} answered`
        : data.stage === 'review' ? 'Checking words' : 'Here are the answers'}
      notice={data.notice}
      score={(p) => {
        const done = data.stage === 'answering' && data.answeredIds.includes(p.id)
        return { value: data.scores[p.id] ?? 0, detail: done ? 'Answered ✓' : undefined, active: done }
      }}
    >
      {data.review ? <WordReviewPanel players={game.players} review={data.review} onHostAction={onHostAction} /> : (
        <div className="big-board">
          <div className="word-prompt">
            <span className="wr-letter-badge">{data.prompt.letter}</span>
            <h3>{data.prompt.category}</h3>
          </div>
          {data.reveal ? (
            <ul className="answer-list">
              {game.players.map((p) => (
                <li key={p.id} className={data.lastPoints?.[p.id] ? 'is-good' : ''}>
                  <strong>{data.reveal![p.id] || 'No answer'}</strong>
                  <span>{p.name} +{data.lastPoints?.[p.id] ?? 0}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </GameStage>
  )
}
