import type { GenericPublicState } from '../adapter'
import { useSecondsLeft } from '../useSecondsLeft'
import { MAX_MISTAKES, formatTimer, type DefuseStage } from './logic'
import { MANUAL_PAGES, type ModuleKind } from './puzzles'

export default function BombDefuseHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as {
    stage: DefuseStage
    defuserId: string
    bombIndex: number
    bombCount: number
    remainingMs: number
    mistakes: number
    modules: { kind: ModuleKind; solved: boolean }[]
    results: boolean[]
    score: number
    teamWon: boolean | null
    notice: string
  }
  const seconds = useSecondsLeft(data.remainingMs)
  const defuser = game.players.find((p) => p.id === data.defuserId)?.name ?? 'Player'
  const status = game.phase === 'finished'
    ? data.teamWon ? 'The team wins!' : 'The team loses.'
    : data.stage === 'ready'
      ? `${defuser} is up next. Get ready…`
      : `${defuser} is defusing. Talk them through it!`

  return (
    <section className="generic-game-host" aria-label="Bomb Defuse table">
      <div className="generic-game-header">
        <h2>Bomb Defuse · Bomb {data.bombIndex + 1} of {data.bombCount}</h2>
        <p className="generic-status">{status}</p>
      </div>
      {game.phase === 'finished' ? null : (
        <p className={`defuse-timer${data.stage === 'bomb' && seconds <= 30 ? ' urgent' : ''}`} role="timer">
          {formatTimer(seconds)}
        </p>
      )}
      {data.stage === 'bomb' ? (
        <>
          <p className="defuse-center">Mistakes: <strong>{data.mistakes} of {MAX_MISTAKES}</strong></p>
          <ul className="defuse-progress">
            {data.modules.map((entry) => (
              <li key={entry.kind} className={`generic-score-chip${entry.solved ? ' active' : ''}`}>
                {MANUAL_PAGES.find((page) => page.kind === entry.kind)!.title}: {entry.solved ? 'solved' : 'armed'}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <ul className="defuse-progress" aria-label="Bomb results">
        {Array.from({ length: data.bombCount }, (_, index) => (
          <li key={index} className="generic-score-chip">
            Bomb {index + 1}: {data.results[index] === undefined ? '—' : data.results[index] ? 'defused' : 'exploded'}
          </li>
        ))}
      </ul>
      <p className="defuse-center">Team score: <strong>{data.score}</strong></p>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
