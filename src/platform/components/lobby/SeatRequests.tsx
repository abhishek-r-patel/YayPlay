import type { SeatClaim } from '../../lib/seatClaims'
import { PlayerAvatar } from './PlayerAvatar'

export function SeatRequests({ claims, busy, onAnswer }: {
  claims: SeatClaim[]; busy: boolean; onAnswer: (id: string, allow: boolean) => void;
}) {
  const claim = claims[0]
  if (!claim) return null
  return <aside className="seat-requests" aria-label="Player return requests" onKeyDown={(event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = buttons.findIndex((button) => button === event.target)
    if (index < 0) return
    event.preventDefault()
    const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
    buttons[(index + direction + buttons.length) % buttons.length]?.focus()
  }}>
    <PlayerAvatar avatarId={claim.avatarId} color={claim.color} name={claim.name} />
    <div className="seat-request-copy" role="status">
      <strong>{claim.name} wants to come back. Is it them?</strong>
      <span>{claims.length > 1 ? `${claims.length} people waiting. ` : ''}Check with them before you approve.</span>
    </div>
    <div className="seat-request-actions">
      <button type="button" className="button button-primary" disabled={busy}
        onClick={() => onAnswer(claim.id, true)}>Let them back in</button>
      <button type="button" className="button button-secondary" disabled={busy}
        onClick={() => onAnswer(claim.id, false)}>No</button>
    </div>
  </aside>
}
