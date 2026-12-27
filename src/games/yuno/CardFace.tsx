import { cardFaceColors, cardMark, colorNames, colorSymbols } from './cardArt'
import type { Card } from './types'

export function CardFace({ card }: { card: Card }) {
  return <span className={`yuno-card-face yuno-face-${card.color ?? 'wild'}`}
    style={{ backgroundColor: cardFaceColors[card.color ?? 'wild'] }} aria-hidden="true">
    <span className="yuno-card-color">{card.color ? `${colorSymbols[card.color]} ${colorNames[card.color]}` : '✦ Wild'}</span>
    <span className="yuno-card-burst"><strong>{cardMark(card)}</strong></span>
    <span className="yuno-card-corner">{cardMark(card)}</span>
  </span>
}
