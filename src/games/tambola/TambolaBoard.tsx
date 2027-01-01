import type { GenericPublicState } from '../adapter'

type Prize = { id: string; label: string; points: number; available: boolean; winnerIds: string[]; open: string[] }

export type TambolaData = {
  called: number[]
  currentNumber: number | null
  scores: Record<string, number>
  prizes: Prize[]
  callSeconds: number
  paused: boolean
  pauseReason: 'host' | 'away' | null
  blockedThrough: Record<string, number>
  notice: string
}

export function TambolaBoard({ game, compact = false }: { game: GenericPublicState; compact?: boolean }) {
  const data = game.data as TambolaData
  const called = new Set(data.called)
  return (
    <div className={`tambola-board${compact ? ' compact' : ''}`}>
      <div className="tambola-call" aria-live="polite">
        <span>{data.paused ? 'Paused' : 'Now calling'}</span>
        <strong>{data.currentNumber ?? '…'}</strong>
        <div aria-label={`Last calls: ${data.called.slice(-5).join(', ') || 'none'}`}>
          {data.called.slice(-5).reverse().map((number, index) => <i key={number} className={index === 0 ? 'latest' : ''}>{number}</i>)}
        </div>
      </div>
      <div className="tambola-number-grid" role="grid" aria-label="Numbers 1 to 90">
        {Array.from({ length: 90 }, (_, index) => index + 1).map((number) => (
          <span key={number} role="gridcell" className={called.has(number) ? 'called' : ''} aria-label={`${number}${called.has(number) ? ', called' : ''}`}>
            {number}
          </span>
        ))}
      </div>
      {!compact ? (
        <div className="tambola-prizes" aria-label="Prizes">
          {data.prizes.map((prize) => {
            const names = prize.winnerIds.map((id) => game.players.find((player) => player.id === id)?.name ?? 'Player').join(', ')
            return (
              <div key={prize.id} className={prize.winnerIds.length ? 'won' : prize.open.length ? 'open' : ''}>
                <strong>{prize.label}</strong>
                <span>{names || (prize.open.length ? 'Claim open…' : `${prize.points} points`)}</span>
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
