import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import { formatCard } from './logic'
import type { PlayingCard } from './logic'

function Cards({ cards }: { cards: PlayingCard[] }) {
  return cards.map((c) => <span key={c.id} className={`bj-mini-card${c.suit === 'H' || c.suit === 'D' ? ' red' : ''}`}>{formatCard(c)}</span>)
}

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

  const maxBet = Math.min(200, pData.chips)
  const minBet = Math.min(10, maxBet)
  const effectiveBet = Math.max(minBet, Math.min(maxBet, bet))

  return (
    <PhonePad label="Make 21 Blackjack controls" title={`${pData.chips} play chips`} info={`Round ${data.round} of ${data.totalRounds}`} notice={data.notice}>
      {data.stage === 'betting' ? (
        alreadyBet ? <p className="pad-message">Bet locked in. Waiting for the others…</p>
          : pData.chips <= 0 ? (
            <>
              <p className="pad-message">You have no chips left, so you sit this round out.</p>
              <button type="button" className="button button-secondary big-action" disabled={disabled} onClick={() => onAction({ type: 'bet', amount: 0 })}>OK</button>
            </>
          ) : (
            <div className="bj-bet-controls">
              <label htmlFor="bj-bet-range">Your bet: <strong>{effectiveBet}</strong> chips</label>
              <input id="bj-bet-range" type="range" min={minBet} max={maxBet} step={maxBet < 10 ? 1 : 10} value={effectiveBet}
                onChange={(e) => setBet(Number(e.target.value))} />
              <button type="button" className="button button-primary big-action" disabled={disabled} onClick={() => onAction({ type: 'bet', amount: effectiveBet })}>
                Bet {effectiveBet} chips
              </button>
            </div>
          )
      ) : (
        <div className="bj-hands-list">
          <div className="bj-hand-card">
            <p><strong>Dealer</strong>{data.dealerTotal !== null ? `: ${data.dealerTotal}` : ''}</p>
            <div className="bj-cards-row"><Cards cards={data.dealerVisible} />{data.dealerHiddenCount > 0 ? <span className="bj-mini-card hidden">?</span> : null}</div>
          </div>
          {pData.hands.map((hand, idx) => (
            <div key={idx} className={`bj-hand-card${isMyTurn && idx === data.activeHandIndex ? ' active' : ''}`}>
              <p><strong>You: {hand.total}</strong> · bet {hand.bet}{hand.outcome || hand.status !== 'playing' ? ` · ${hand.outcome ?? hand.status}` : ''}</p>
              <div className="bj-cards-row"><Cards cards={hand.cards} /></div>
            </div>
          ))}
        </div>
      )}
      {activeHand ? (
        <div className="bj-action-row">
          <button type="button" className="button button-primary" disabled={disabled} onClick={() => onAction({ type: 'hit' })}>Hit<small>one more card</small></button>
          <button type="button" className="button button-secondary" disabled={disabled} onClick={() => onAction({ type: 'stand' })}>Stand<small>stop here</small></button>
          <button type="button" className="button button-secondary" disabled={disabled || !activeHand.canDouble} onClick={() => onAction({ type: 'double' })}>Double<small>bet twice, one card</small></button>
          <button type="button" className="button button-secondary" disabled={disabled || !activeHand.canSplit} onClick={() => onAction({ type: 'split' })}>Split<small>make two hands</small></button>
        </div>
      ) : null}
    </PhonePad>
  )
}
