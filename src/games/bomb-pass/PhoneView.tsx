import type { GenericPublicState } from '../adapter'

export default function BombPassPhoneView({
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
    aliveIds: string[]; holderId: string; tapsDone: number; tapsNeeded: number; notice: string | null
  }
  const alive = data.aliveIds.includes(playerId)
  const won = game.phase === 'finished' && game.winnerId === playerId
  const holding = alive && data.holderId === playerId && game.phase === 'playing'
  const unlocked = data.tapsDone >= data.tapsNeeded
  const targets = game.players.filter((p) => p.id !== playerId && data.aliveIds.includes(p.id))

  return (
    <section className="generic-phone-pad" aria-label="Bomb Pass controls">
      <div className="generic-phone-head">
        <strong>{won ? '🏆 You win!' : !alive ? 'Eliminated 💥' : holding ? 'YOU HAVE THE BOMB 💣' : 'Safe for now'}</strong>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
      {holding ? (
        !unlocked ? (
          <button type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'defuse-tap' })}>
            Defuse tap ({data.tapsDone}/{data.tapsNeeded})
          </button>
        ) : (
          <div className="bj-hands-list">
            {targets.map((t) => (
              <button key={t.id} type="button" className="btn-secondary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'pass', targetId: t.id })}>
                Pass to {t.name}
              </button>
            ))}
          </div>
        )
      ) : null}
    </section>
  )
}
