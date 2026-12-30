import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'

export default function PassThePoisonPhoneView({
  game,
  privateState,
  playerId,
  disabled,
  onAction,
}: {
  game: GenericPublicState
  privateState: GenericPrivateState | null
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const data = game.data as {
    lives: Record<string, number>
    eliminated: string[]
    holderId: string | null
    targetId: string | null
    stage: 'choose-pass' | 'choose-accept'
    notice: string | null
  }
  const priv = (privateState?.data ?? {}) as { secretChoice?: 'pass' | 'keep' | null }
  const aliveTargets = game.players.filter((p) => p.id !== playerId && !data.eliminated.includes(p.id))
  const [selectedTarget, setSelectedTarget] = useState<string>('')
  const targetId = aliveTargets.some((p) => p.id === selectedTarget) ? selectedTarget : (aliveTargets[0]?.id ?? '')
  const isHolder = game.phase === 'playing' && data.holderId === playerId
  const isTarget = game.phase === 'playing' && data.targetId === playerId
  const isOut = data.eliminated.includes(playerId)
  const hp = data.lives[playerId] ?? 0

  return (
    <section className="generic-game-phone" aria-label="Pass the Poison controller">
      <div className="generic-phone-header">
        <h2>Pass the Poison</h2>
        <p>
          {game.phase === 'finished'
            ? game.winnerId === playerId ? 'You survived and win!' : 'Match finished'
            : isOut ? 'You were eliminated.' : `Lives: ${'♥'.repeat(Math.max(0, hp))}`}
        </p>
      </div>

      {isHolder && data.stage === 'choose-pass' ? (
        <div className="poison-controls">
          <p className="generic-notice">Secretly pick who to offer a cup to, and whether you PASS or KEEP the poison.</p>
          {aliveTargets.length > 1 ? (
            <div className="poison-targets" role="group" aria-label="Target player">
              {aliveTargets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`button ${targetId === p.id ? 'button-primary' : 'button-secondary'}`}
                  onClick={() => setSelectedTarget(p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          ) : null}
          <div className="party-choice-grid">
            <button type="button" className="button button-primary" disabled={disabled} onClick={() => onAction({ type: 'set-cup', choice: 'pass', targetId })}>
              Pass Poison
            </button>
            <button type="button" className="button button-secondary" disabled={disabled} onClick={() => onAction({ type: 'set-cup', choice: 'keep', targetId })}>
              Keep Poison (Bluff)
            </button>
          </div>
        </div>
      ) : null}

      {isTarget && data.stage === 'choose-accept' ? (
        <div className="poison-controls">
          <p className="generic-notice">A cup has been slid to you. Do you trust them?</p>
          <div className="party-choice-grid">
            <button type="button" className="button button-primary" disabled={disabled} onClick={() => onAction({ type: 'respond', decision: 'accept' })}>
              Accept &amp; Drink
            </button>
            <button type="button" className="button button-danger" disabled={disabled} onClick={() => onAction({ type: 'respond', decision: 'swap' })}>
              Swap / Reject
            </button>
          </div>
        </div>
      ) : null}

      {priv.secretChoice ? (
        <p className="generic-notice">Secret reminder: you chose to <strong>{priv.secretChoice.toUpperCase()}</strong> the poison.</p>
      ) : null}
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
