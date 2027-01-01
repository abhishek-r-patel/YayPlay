import { useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import { CardFace } from './CardFace'
import {
  HAND_SIZE,
  type CardSpot,
  type PowerKind,
  type RoundResult,
  type SeenCard,
  type SneakCard,
  type SneakStage,
} from './logic'

const SLOTS = Array.from({ length: HAND_SIZE }, (_, slot) => slot)

const POWER_HELP: Record<PowerKind, string> = {
  'peek-own': 'Tap one of your cards to peek at it.',
  'peek-other': 'Tap another player’s card to peek at it.',
  swap: 'Tap one of your cards, then another player’s card to swap them blind.',
  king: 'Tap any card to look at it.',
}

export default function SneakPeekPhoneView({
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
    stage: SneakStage
    current: number
    power: PowerKind | null
    callerId: string | null
    discardTop: SneakCard | null
    ready: string[]
    totals: Record<string, number>
    lastRound: RoundResult | null
    notice: string
  }
  const priv = (privateState?.data ?? {}) as { seen?: SeenCard[]; drawn?: SneakCard | null; looked?: CardSpot | null }
  const seen = priv.seen ?? []
  const drawn = priv.drawn ?? null
  const looked = priv.looked ?? null
  const isTurn = game.phase === 'playing' && !disabled && game.players[data.current]?.id === playerId
  const power = isTurn && data.stage === 'power' ? data.power : null

  // A half-finished choice must not carry over to the next step.
  const step = `${data.current}-${data.stage}`
  const [choice, setChoice] = useState<{ step: string; taking: boolean; ownSlot: number | null }>(
    { step, taking: false, ownSlot: null },
  )
  const { taking, ownSlot } = choice.step === step ? choice : { taking: false, ownSlot: null }

  const faceAt = (ownerId: string, slot: number) =>
    data.lastRound?.hands[ownerId]?.[slot]
      ?? seen.find((entry) => entry.ownerId === ownerId && entry.slot === slot)?.card
      ?? null

  const tapOwn = (slot: number): (() => void) | undefined => {
    if (!isTurn) return undefined
    if (data.stage === 'holding') return () => onAction({ type: 'swap', slot })
    if (data.stage === 'turn' && taking) return () => onAction({ type: 'take', slot })
    if (power === 'peek-own') return () => onAction({ type: 'power', slot })
    if (power === 'swap') return () => setChoice({ step, taking: false, ownSlot: slot })
    if (power === 'king') {
      return looked
        ? () => onAction({ type: 'power', ownSlot: slot })
        : () => onAction({ type: 'power', targetId: playerId, slot })
    }
    return undefined
  }

  const tapOther = (targetId: string, slot: number): (() => void) | undefined => {
    if (targetId === data.callerId) return undefined
    if (power === 'peek-other' || (power === 'king' && !looked)) return () => onAction({ type: 'power', targetId, slot })
    if (power === 'swap' && ownSlot !== null) return () => onAction({ type: 'power', ownSlot, targetId, slot })
    return undefined
  }

  const showOthers = power === 'peek-other' || power === 'swap' || (power === 'king' && !looked)

  const seesOthers = showOthers || seen.some((entry) => entry.ownerId !== playerId) || data.stage === 'reveal'
  const help = data.stage === 'peek' && !data.ready.includes(playerId) ? 'Look at two of your cards, once'
    : taking ? 'Now tap the card you want to replace'
      : isTurn && data.stage === 'holding' ? 'Tap a card to swap it, or discard'
        : power ? (looked ? 'Tap your card to swap, or skip' : POWER_HELP[power]) : 'Lowest total wins'

  return (
    <PhonePad
      label="Sneak Peek controller"
      title={help}
      info={`${data.totals[playerId] ?? 0} points`}
      notice={data.notice}
      board={(
        <div className={`sneak-hands${seesOthers ? ' with-others' : ''}`}>
          <div className="sneak-grid" role="group" aria-label="Your cards">
            {SLOTS.map((slot) => (
              <CardFace key={slot} card={faceAt(playerId, slot)} label={`Your card ${slot + 1}`} selected={ownSlot === slot} onClick={tapOwn(slot)} />
            ))}
          </div>
          {isTurn && data.stage === 'holding' && drawn ? (
            <div className="sneak-drawn"><CardFace card={drawn} label="Drawn card" /><small>You drew</small></div>
          ) : null}
          {seesOthers ? (
            <div className="sneak-others">
              {game.players.filter((p) => p.id !== playerId).map((p) => (
                <div key={p.id} className="sneak-other">
                  <span>{p.name}{p.id === data.callerId ? ' (locked)' : ''}</span>
                  <div className="sneak-row">
                    {SLOTS.map((slot) => (
                      <CardFace key={slot} card={faceAt(p.id, slot)} label={`${p.name} card ${slot + 1}`} onClick={tapOther(p.id, slot)} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    >
      {data.stage === 'peek' && !data.ready.includes(playerId) ? (
        <button type="button" className="button button-primary big-action" disabled={disabled} onClick={() => onAction({ type: 'peek-start' })}>Peek at my bottom two cards</button>
      ) : isTurn && data.stage === 'turn' ? (
        <div className="choice-row">
          <button type="button" className="button button-primary" onClick={() => onAction({ type: 'draw' })}>Draw a card</button>
          {data.discardTop ? (
            <button type="button" className="button button-secondary" aria-pressed={taking} onClick={() => setChoice({ step, taking: !taking, ownSlot: null })}>
              {taking ? 'Cancel' : `Take ${data.discardTop.rank}${data.discardTop.suit}`}
            </button>
          ) : null}
          {data.callerId === null ? (
            <button type="button" className="button button-danger" onClick={() => onAction({ type: 'call' })}>Call last round</button>
          ) : null}
        </div>
      ) : isTurn && data.stage === 'holding' ? (
        <button type="button" className="button button-secondary big-action" onClick={() => onAction({ type: 'discard' })}>Discard</button>
      ) : power ? (
        <button type="button" className="button button-secondary big-action" onClick={() => onAction({ type: 'skip' })}>Skip</button>
      ) : null}
    </PhonePad>
  )
}
