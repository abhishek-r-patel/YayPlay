import type { SneakCard } from './logic'

export function CardFace({
  card,
  label,
  selected = false,
  onClick,
}: {
  card: SneakCard | null
  label: string
  selected?: boolean
  onClick?: () => void
}) {
  const red = card?.suit === '♥' || card?.suit === '♦'
  const className = `bluff-card sneak-card${card ? '' : ' back'}${red ? ' red' : ''}${selected ? ' selected' : ''}`
  const text = card ? `${card.rank} ${card.suit}` : 'face down'
  const face = card ? <><span>{card.rank === 'Joker' ? 'Jkr' : card.rank}</span><small>{card.suit}</small></> : <span>?</span>
  if (!onClick) return <span className={className} role="img" aria-label={`${label}: ${text}`}>{face}</span>
  return (
    <button type="button" className={className} aria-label={`${label}: ${text}`} aria-pressed={selected} onClick={onClick}>
      {face}
    </button>
  )
}
