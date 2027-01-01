import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { FitTiles, PhonePad } from '../layout'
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
    <PhonePad
      label="Bluff / Cheat controller"
      title={<>Play as <strong className="rank-tag">{data.declaredRank}</strong></>}
      info={`${data.pileSize} in the pile`}
      notice={data.notice}
      board={(
        <FitTiles ratio={0.72} max={110} gap={6} label="Your cards">
          {hand.map((card) => {
            const picked = validSelected.includes(card.id)
            return (
              <button key={card.id} type="button" className={`play-card ${card.color}${picked ? ' selected' : ''}`}
                disabled={!isTurn} aria-pressed={picked} onClick={() => toggle(card.id)}>
                <span>{card.rank}</span><small>{card.suit}</small>
              </button>
            )
          })}
        </FitTiles>
      )}
    >
      {canCallBluff ? (
        <button type="button" className="button button-danger big-action" onClick={() => onAction({ type: 'bluff' })}>BLUFF!</button>
      ) : (
        <button type="button" className="button button-primary big-action" disabled={!isTurn || validSelected.length < 1}
          onClick={() => {
            onAction({ type: 'play', cardIds: validSelected })
            setSelected([])
          }}>
          {!isTurn ? 'Wait for your turn' : validSelected.length ? `Play ${validSelected.length} as ${data.declaredRank}` : 'Pick 1 to 4 cards'}
        </button>
      )}
    </PhonePad>
  )
}
