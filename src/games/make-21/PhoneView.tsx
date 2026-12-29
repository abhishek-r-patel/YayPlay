import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { formatCard } from './logic'
import type { PlayingCard } from './logic'

export default function Make21PhoneView({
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
  const [bet, setBet] = useState(50)
  const data = game.data as {
    stage: 'betting' | 'acting' | 'round-ended'
    round: number; totalRounds: number
    dealerVisible: PlayingCard[]; dealerHiddenCount: number; dealerTotal: number | null
    betsPlaced: Record<string, boolean>; activePlayerIndex: number; activeHandIndex: number
    notice: string | null
  }
  const pData = (privateState?.data ?? { chips: 0, hands: [] }) as {
    chips: number
    hands: Array<{
      cards: PlayingCard[]; bet: number; total: number; status: string
      outcome?: string; canDouble: boolean; canSplit: boolean
    }>
  }
  const myIndex = game.players.findIndex((p) => p.id === playerId)
  const isMyTurn = game.phase === 'playing' && data.stage === 'acting' && myIndex === data.activePlayerIndex
  const activeHand = isMyTurn ? pData.hands[data.activeHandIndex] : null
  const alreadyBet = !!data.betsPlaced[playerId]

  return (
    <section className="generic-phone-pad" aria-label="Make 21 Blackjack controls">
      <div className="generic-phone-head">
        <strong>{pData.chips} play-money chips</strong>
        <span>Round {data.round} of {data.totalRounds}</span>
      </div>
      {data.notice ? <p className="generic-notice" role="status">{data.notice}</p> : null}

      <div className="bj-dealer-strip">
        <strong>Dealer:</strong>
        {data.dealerVisible.map((c) => <span key={c.id} className="bj-mini-card">{formatCard(c)}</span>)}
        {data.dealerHiddenCount > 0 ? <span className="bj-mini-card hidden">?</span> : null}
        {data.dealerTotal !== null ? <span className="bj-total">({data.dealerTotal})</span> : null}
      </div>

      {data.stage === 'betting' ? (
        alreadyBet ? (
          <p className="generic-status">Bet locked in. Waiting for the other players…</p>
        ) : pData.chips <= 0 ? (
          <div className="bj-bet-controls">
            <p className="generic-status">Out of play-money chips — sitting out this round.</p>
            <button
              type="button"
              className="btn-secondary generic-big-action"
              disabled={disabled}
              onClick={() => onAction({ type: 'bet', amount: 0 })}
            >
              Ready (0 chips)
            </button>
          </div>
        ) : (
          <div className="bj-bet-controls">
            {(() => {
              const maxBet = Math.min(200, pData.chips)
              const minBet = Math.min(10, maxBet)
              const effectiveBet = Math.max(minBet, Math.min(maxBet, bet))
              return <>
                <label htmlFor="bj-bet-range">Your bet: <strong>{effectiveBet}</strong> chips</label>
                <input
                  id="bj-bet-range"
                  type="range"
                  min={minBet}
                  max={maxBet}
                  step={maxBet < 10 ? 1 : 10}
                  value={effectiveBet}
                  onChange={(e) => setBet(Number(e.target.value))}
                />
                <button
                  type="button"
                  className="btn-primary generic-big-action"
                  disabled={disabled}
                  onClick={() => onAction({ type: 'bet', amount: effectiveBet })}
                >
                  Deal ({effectiveBet} chips)
                </button>
              </>
            })()}
          </div>
        )
      ) : (
        <div className="bj-hands-list">
          {pData.hands.map((hand, idx) => (
            <div key={idx} className={`bj-hand-card${isMyTurn && idx === data.activeHandIndex ? ' active' : ''}`}>
              <div className="bj-cards-row">
                {hand.cards.map((c) => <span key={c.id} className="bj-mini-card">{formatCard(c)}</span>)}
              </div>
              <p>Total: <strong>{hand.total}</strong> · Bet: {hand.bet} · {hand.outcome ?? hand.status}</p>
            </div>
          ))}
        </div>
      )}

      {activeHand ? (
        <div className="bj-action-row">
          <button type="button" className="btn-primary" disabled={disabled} onClick={() => onAction({ type: 'hit' })}>Hit</button>
          <button type="button" className="btn-secondary" disabled={disabled} onClick={() => onAction({ type: 'stand' })}>Stand</button>
          <button type="button" className="btn-secondary" disabled={disabled || !activeHand.canDouble} onClick={() => onAction({ type: 'double' })}>Double</button>
          <button type="button" className="btn-secondary" disabled={disabled || !activeHand.canSplit} onClick={() => onAction({ type: 'split' })}>Split</button>
        </div>
      ) : null}

      {data.stage === 'round-ended' && game.phase === 'playing' ? (
        <button type="button" className="btn-primary generic-big-action" disabled={disabled} onClick={() => onAction({ type: 'next-round' })}>
          Start next round
        </button>
      ) : null}
    </section>
  )
}
