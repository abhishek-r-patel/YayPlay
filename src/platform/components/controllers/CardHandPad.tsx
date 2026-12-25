import { useEffect, useRef, useState } from 'react'
import { BellRing, Layers2, X } from 'lucide-react'
import { COLORS } from '../../../games/color-clash/types'
import type { Card, Color } from '../../../games/color-clash/types'

type Props = {
  cards: Card[]
  playableCardIds: string[]
  isTurn: boolean
  waitingFor: string | null
  canCall: boolean
  callDeadline: number | null
  connected: boolean
  pending: boolean
  onPlay: (cardId: string, color?: Color) => void
  onDraw: () => void
  onCall: () => void
}

const colorNames: Record<Color, string> = { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' }
const symbols: Record<Color, string> = { red: '●', blue: '◆', green: '■', yellow: '▲' }

function cardName(card: Card): string {
  const name = card.kind === 'number' ? String(card.value) : {
    skip: 'Skip', reverse: 'Reverse', draw2: 'Draw two', wild: 'Wild', wild4: 'Wild draw four',
  }[card.kind]
  return card.color === null ? name : `${colorNames[card.color]} ${name}`
}

export function CardHandPad(props: Props) {
  const [wild, setWild] = useState<Card | null>(null)
  const [now, setNow] = useState(Date.now())
  const dialog = useRef<HTMLDialogElement>(null)
  const playable = new Set(props.playableCardIds)
  const canAct = props.connected && !props.pending && props.isTurn

  useEffect(() => {
    if (wild && canAct) dialog.current?.showModal()
    else if (dialog.current?.open) dialog.current.close()
  }, [wild, canAct])

  useEffect(() => {
    if (!canAct) setWild(null)
  }, [canAct])

  useEffect(() => {
    if (!props.canCall || props.callDeadline === null) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [props.canCall, props.callDeadline])

  const play = (card: Card) => {
    if (!canAct || !playable.has(card.id)) return
    if (card.color === null) setWild(card)
    else props.onPlay(card.id)
  }

  return <section className="hand-pad" aria-label="Your cards">
    <p className="turn-banner" role="status">
      {!props.connected ? 'Reconnecting…' : props.pending ? 'Waiting for confirmation…' :
        props.isTurn ? 'Your turn' : `Waiting for ${props.waitingFor ?? 'the host'}`}
    </p>
    <div className="hand-scroll" aria-label="Card hand">
      {props.cards.map((card) => <button
        key={card.id}
        type="button"
        className={`hand-card card-${card.color ?? 'wild'}${playable.has(card.id) ? ' is-playable' : ''}`}
        aria-label={cardName(card)}
        disabled={!canAct || !playable.has(card.id)}
        onClick={() => play(card)}
      >
        <span aria-hidden="true">{card.color === null ? '✦' : symbols[card.color]}</span>
        <strong>{cardName(card)}</strong>
      </button>)}
    </div>
    <div className="hand-actions">
      <button type="button" className="button button-secondary" disabled={!canAct} onClick={props.onDraw}><Layers2 aria-hidden="true" />Draw card</button>
      {props.canCall && <button type="button" className="button button-primary" disabled={!props.connected || props.pending} onClick={props.onCall}>
        <BellRing aria-hidden="true" />Call last card!
      </button>}
    </div>
    {props.canCall && props.callDeadline !== null && <p role="status">
      Call now: approximately <span className="game-timer">{Math.max(0, Math.ceil((props.callDeadline - now) / 1000))} seconds</span> left.
    </p>}
    <dialog ref={dialog} className="color-dialog" onCancel={() => setWild(null)} onClose={() => setWild(null)}>
      <h2>Choose the next color</h2>
      <div className="color-options">
        {COLORS.map((color) => <button type="button" key={color} className={`color-choice card-${color}`} onClick={() => {
          if (wild && canAct) props.onPlay(wild.id, color)
          setWild(null)
        }}>{symbols[color]} {colorNames[color]}</button>)}
      </div>
      <button type="button" className="button button-secondary" onClick={() => setWild(null)}><X aria-hidden="true" />Cancel</button>
    </dialog>
  </section>
}
