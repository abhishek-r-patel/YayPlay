import { cardFaceColors, cardMark, colorNames, colorSymbols } from './cardArt'
import type { Card } from './types'

export function CardFace({ card }: { card: Card }) {
  const isPureWild = card.color === null && card.kind === 'wild'
  return <span className={`yuno-card-face yuno-face-${card.color ?? 'wild'}`}
    style={{ backgroundColor: cardFaceColors[card.color ?? 'wild'] }} aria-hidden="true">
    <span className="yuno-card-color">{card.color ? `${colorSymbols[card.color]} ${colorNames[card.color]}` : '✦ Wild'}</span>
    <span className="yuno-card-center">
      {isPureWild ? <span className="yuno-wild-emblem" /> : <strong>{cardMark(card)}</strong>}
    </span>
    <span className="yuno-card-corner">{isPureWild ? 'W' : cardMark(card)}</span>
  </span>
}
