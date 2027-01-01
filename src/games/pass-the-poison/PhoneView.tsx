import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'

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

  const targetName = aliveTargets.find((p) => p.id === targetId)?.name ?? 'them'

  return (
    <PhonePad label="Pass the Poison controller" title={isOut ? 'You are out' : 'Your lives'}
      info={isOut ? undefined : <span className="hearts" aria-label={`${hp} lives`}>{'♥'.repeat(Math.max(0, hp))}</span>} notice={data.notice}>
      {isHolder && data.stage === 'choose-pass' ? (
        <>
          <p className="pad-question">Secret: who gets a cup, and is it poisoned?</p>
          {aliveTargets.length > 1 ? (
            <div className="choice-row" role="group" aria-label="Who gets the cup?">
              {aliveTargets.map((p) => (
                <button key={p.id} type="button" className={`button ${targetId === p.id ? 'button-primary' : 'button-secondary'}`}
                  aria-pressed={targetId === p.id} onClick={() => setSelectedTarget(p.id)}>{p.name}</button>
              ))}
            </div>
          ) : null}
          <div className="fill-list">
            <button type="button" className="button button-danger" disabled={disabled} onClick={() => onAction({ type: 'set-cup', choice: 'pass', targetId })}>
              Give {targetName} the poison
            </button>
            <button type="button" className="button button-primary" disabled={disabled} onClick={() => onAction({ type: 'set-cup', choice: 'keep', targetId })}>
              Give a safe cup (I keep the poison)
            </button>
          </div>
        </>
      ) : isTarget && data.stage === 'choose-accept' ? (
        <>
          <p className="pad-question">You are offered a cup. Do you trust it?</p>
          <div className="fill-list">
            <button type="button" className="button button-primary" disabled={disabled} onClick={() => onAction({ type: 'respond', decision: 'accept' })}>Drink it</button>
            <button type="button" className="button button-danger" disabled={disabled} onClick={() => onAction({ type: 'respond', decision: 'swap' })}>Swap the cups</button>
          </div>
        </>
      ) : (
        <p className="pad-message">{priv.secretChoice
          ? `Keep a straight face! ${priv.secretChoice === 'pass' ? 'You gave away the poison.' : 'You kept the poison.'}`
          : isOut ? 'Cheer for the others!' : 'Watch their faces. Who is bluffing?'}</p>
      )}
    </PhonePad>
  )
}
