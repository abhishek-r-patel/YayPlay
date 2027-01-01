import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
import WordReviewPanel from '../WordReviewPanel'
import type { ReviewItem } from '../wordReview'
import type { WordPrompt } from './logic'

export default function WordRushHostView({ game, onHostAction }: { game: GenericPublicState; onHostAction?: (action: unknown) => void }) {
  const data = game.data as {
    stage: 'typing' | 'review' | 'reveal'; round: number; totalRounds: number
    prompt: WordPrompt; wordCounts: Record<string, number>
    revealUnique: Record<string, string[]> | null
    review: ReviewItem[] | null; moreToCheck?: boolean; doneIds?: string[]
    scores: Record<string, number>; notice: string | null
  }

  return (
    <GameStage
      game={game}
      label="Word Rush board"
      title={`Word Rush · Round ${data.round} of ${data.totalRounds}`}
      status={data.stage === 'typing' ? 'Type words on your phone' : data.stage === 'review' ? 'Checking words' : 'Words nobody else had'}
      notice={data.notice}
      score={(p) => {
        const words = data.wordCounts[p.id] ?? 0
        const done = data.stage === 'typing' && (data.doneIds?.includes(p.id) ?? false)
        return { value: data.scores[p.id] ?? 0, detail: `${words} ${words === 1 ? 'word' : 'words'}${done ? ' · done ✓' : ''}`, active: done }
      }}
    >
      {data.review ? (
        // A new set of words starts again at its first page.
        <WordReviewPanel key={`${data.review[0]?.playerId}:${data.review[0]?.word}`} players={game.players}
          review={data.review} more={data.moreToCheck} onHostAction={onHostAction} />
      ) : (
        <div className="big-board">
          <div className="word-prompt">
            <span className="wr-letter-badge">{data.prompt.letter}</span>
            <h3>{data.prompt.category}</h3>
          </div>
          {data.revealUnique ? (
            <ul className="answer-list">
              {game.players.map((p) => {
                const words = data.revealUnique![p.id] ?? []
                return (
                  <li key={p.id} className={words.length ? 'is-good' : ''}>
                    <strong>{words.join(', ') || 'None this time'}</strong><span>{p.name} +{words.length * 100}</span>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      )}
    </GameStage>
  )
}
