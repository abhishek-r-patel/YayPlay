import type { GenericPublicState } from '../adapter'
import { GameStage } from '../layout'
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
    notice: string
  }
  const seconds = useSecondsLeft(data.remainingMs)
  const defuser = game.players.find((p) => p.id === data.defuserId)?.name ?? 'Player'

  return (
    <GameStage
      game={game}
      label="Bomb Defuse table"
      title={`Bomb Defuse · Bomb ${data.bombIndex + 1} of ${data.bombCount}`}
      status={data.stage === 'ready' ? `${defuser} is up next. Get ready…` : `Help ${defuser} defuse it!`}
      notice={data.notice}
      timer={false}
      score={(p) => ({ value: '', detail: p.id === data.defuserId ? 'Defusing' : 'Has the manual' })}
    >
      <div className="big-board">
        {game.phase === 'finished' ? null : (
          <p className={`defuse-timer${data.stage === 'bomb' && seconds <= 30 ? ' urgent' : ''}`} role="timer">{formatTimer(seconds)}</p>
        )}
        {data.stage === 'bomb' ? (
          <>
            <ul className="defuse-progress" aria-label="Parts of the bomb">
              {data.modules.map((entry) => (
                <li key={entry.kind} className={entry.solved ? 'is-done' : ''}>
                  {MANUAL_PAGES.find((page) => page.kind === entry.kind)!.title} {entry.solved ? '✓' : '…'}
                </li>
              ))}
            </ul>
            <p className="big-line">Mistakes: <strong>{data.mistakes} of {MAX_MISTAKES}</strong></p>
          </>
        ) : null}
        <ul className="defuse-progress" aria-label="Bomb results">
          {Array.from({ length: data.bombCount }, (_, index) => (
            <li key={index} className={data.results[index] ? 'is-done' : data.results[index] === false ? 'is-lost' : ''}>
              Bomb {index + 1} {data.results[index] === undefined ? '…' : data.results[index] ? '✓' : '💥'}
            </li>
          ))}
        </ul>
        <p className="big-line">Team score: <strong>{data.score}</strong></p>
      </div>
    </GameStage>
  )
}
