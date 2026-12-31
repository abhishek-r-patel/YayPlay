import type { GenericPublicState } from '../adapter'
import { useSecondsLeft } from '../useSecondsLeft'
import ArenaView, { type BumperData } from './ArenaView'

export default function BumperBlobsHostView({ game }: { game: GenericPublicState }) {
  const data = game.data as BumperData
  const seconds = useSecondsLeft(data.remainingMs)
  const status = game.phase === 'finished'
    ? 'Final scores'
    : data.stage === 'aim'
      ? `Aim now · ${seconds}s`
      : data.stage === 'rolling' ? 'Launch!' : 'Round over'

  return (
    <section className="generic-game-host" aria-label="Bumper Blobs platform">
      <div className="generic-game-header">
        <h2>Round {data.round + 1} of {data.rounds} · Turn {data.turn}</h2>
        <p className="generic-status">{status}</p>
      </div>
      <ArenaView game={game} />
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      <ul className="blob-scores" aria-label="Scores">
        {data.blobs.map((blob, i) => (
          <li key={blob.id}>
            <span className="blob-dot" style={{ background: game.players[i]!.color }} aria-hidden="true" />
            <strong>{game.players[i]!.name}</strong> {blob.score}
            {data.stage === 'aim' ? (
              <small>
                {blob.out ? ' · ghost' : ''}
                {data.readyIds.includes(blob.id) ? ' · ready ✓' : ''}
              </small>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
