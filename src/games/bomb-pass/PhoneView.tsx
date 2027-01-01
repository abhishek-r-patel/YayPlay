import type { GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'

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
  const holding = alive && data.holderId === playerId && game.phase === 'playing'
  const unlocked = data.tapsDone >= data.tapsNeeded
  const targets = game.players.filter((p) => p.id !== playerId && data.aliveIds.includes(p.id))

  return (
    <PhonePad label="Bomb Pass controls" title={!alive ? 'You are out' : holding ? 'You have the bomb!' : 'You are safe for now'} notice={data.notice}>
      {!holding ? <p className="pad-message"><span aria-hidden="true">{alive ? '😌' : '💥'}</span>{alive ? 'Watch out, it may come to you.' : 'Cheer for the others!'}</p>
        : !unlocked ? (
          <button type="button" className="button button-danger fill-action" disabled={disabled} onClick={() => onAction({ type: 'defuse-tap' })}>
            <span aria-hidden="true">💣</span>Tap fast! {data.tapsDone} of {data.tapsNeeded}
          </button>
        ) : (
          <div className="fill-list">
            {targets.map((t) => (
              <button key={t.id} type="button" className="button button-primary" disabled={disabled} onClick={() => onAction({ type: 'pass', targetId: t.id })}>
                Pass to {t.name}
              </button>
            ))}
          </div>
        )}
    </PhonePad>
  )
}
