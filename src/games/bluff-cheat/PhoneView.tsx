import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import type { BluffCard } from './logic'

export default function BluffCheatPhoneView({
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
    pileSize: number
    current: number
    declaredRank: string
    lastPlay: { playerId: string; declaredRank: string; count: number } | null
    bluffOpen: boolean
    notice: string | null
  }
  const priv = (privateState?.data ?? {}) as { hand?: BluffCard[] }
  const hand = priv.hand ?? []
  const [selected, setSelected] = useState<string[]>([])
  const validSelected = selected.filter((id) => hand.some((c) => c.id === id))
  const isTurn = game.phase === 'playing' && !data.bluffOpen && game.players[data.current]?.id === playerId && !disabled
  const canCallBluff = game.phase === 'playing' && data.bluffOpen && data.lastPlay?.playerId !== playerId && !disabled

  const toggle = (id: string) => {
    setSelected((prev) => {
      const cleaned = prev.filter((x) => hand.some((c) => c.id === x))
      if (cleaned.includes(id)) return cleaned.filter((x) => x !== id)
      if (cleaned.length >= 4) return cleaned
      return [...cleaned, id]
    })
  }

  return (
    <section className="generic-game-phone" aria-label="Bluff / Cheat controller">
      <div className="generic-phone-header">
        <h2>Bluff / Cheat</h2>
        <p>Declare: <strong>{data.declaredRank}</strong> · Pile: <strong>{data.pileSize}</strong></p>
      </div>

      {canCallBluff ? (
        <button
          type="button"
          className="button button-danger snap-big-btn is-live"
          onClick={() => onAction({ type: 'bluff' })}
        >
          BLUFF!
        </button>
      ) : null}

      <div className="bluff-hand" role="group" aria-label="Your cards">
        {hand.map((card) => {
          const picked = validSelected.includes(card.id)
          return (
            <button
              key={card.id}
              type="button"
              className={`bluff-card ${card.color}${picked ? ' selected' : ''}`}
              disabled={!isTurn}
              onClick={() => toggle(card.id)}
            >
              <span>{card.rank}</span>
              <small>{card.suit}</small>
            </button>
          )
        })}
      </div>

      {isTurn ? (
        <button
          type="button"
          className="button button-primary"
          disabled={validSelected.length < 1}
          onClick={() => {
            onAction({ type: 'play', cardIds: validSelected })
            setSelected([])
          }}
        >
          Play {validSelected.length} as {data.declaredRank}
        </button>
      ) : null}

      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}
    </section>
  )
}
