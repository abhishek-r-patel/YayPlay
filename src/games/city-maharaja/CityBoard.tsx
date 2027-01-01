import type { GenericPublicState } from '../adapter'
import { CITY_SPACES, boardCell, shortMoney } from './board'
import type { CityTrade } from './logic'

export type CityData = {
  stage: 'roll' | 'jam' | 'buy' | 'action' | 'debt' | 'trade' | 'finished'
  current: number
  actingSeat: number
  turn: number
  round: number
  rounds: number
  cardMix: 'friendly' | 'risky'
  positions: number[]
  money: number[]
  owners: (number | null)[]
  buildings: number[]
  bankrupt: boolean[]
  jammed: boolean[]
  dice: [number, number] | null
  debt: { amount: number; creditor: number | null } | null
  trade: CityTrade | null
  offersUsed: number
  lastCard: string | null
  notice: string
}

export const SEAT_SIGNS = ['A', 'B', 'C', 'D', 'E', 'F'] as const
export const SEAT_COLORS = ['#d4474d', '#1f5796', '#1e8a72', '#e0a62d', '#7a52a1', '#d66b25'] as const

export function CityBoard({ game, compact = false }: { game: GenericPublicState; compact?: boolean }) {
  const data = game.data as CityData
  return (
    <div className={`city-board${compact ? ' compact' : ''}`}>
      {CITY_SPACES.map((space, index) => {
        const cell = boardCell(index)
        const owner = data.owners[index]
        const pawns = data.positions.flatMap((position, seat) => position === index && !data.bankrupt[seat] ? [seat] : [])
        return (
          <div
            key={space.id}
            className={`city-space is-${space.kind}`}
            style={{ gridRow: cell.row + 1, gridColumn: cell.col + 1, '--owner': owner == null ? 'transparent' : SEAT_COLORS[owner] } as React.CSSProperties}
            aria-label={`${index + 1}. ${space.name}${space.price ? `, ${shortMoney(space.price)}` : ''}${owner != null ? `, owned by ${game.players[owner]?.name}` : ''}`}
          >
            <strong>{space.short}</strong>
            <span>{space.price ? shortMoney(space.price) : space.fee ? `Pay ${shortMoney(space.fee)}` : space.kind === 'card' ? '?' : ''}</span>
            {space.kind === 'city' ? <i className="city-buildings">{'■'.repeat(data.buildings[index] ?? 0) || '·'}</i> : null}
            <div className="city-pawns" aria-hidden="true">
              {pawns.map((seat) => <i key={seat} style={{ background: SEAT_COLORS[seat] }}>{SEAT_SIGNS[seat]}</i>)}
            </div>
          </div>
        )
      })}
      <div className="city-center">
        <span>Round {Math.min(data.round, data.rounds)} of {data.rounds}</span>
        <strong>City<br />Maharaja</strong>
        {data.dice ? <div className="city-dice" aria-label={`Rolled ${data.dice[0]} and ${data.dice[1]}`}><i>{data.dice[0]}</i><i>{data.dice[1]}</i></div> : <small>₹1.2L each</small>}
        {!compact ? <p>{data.lastCard ?? data.notice}</p> : null}
      </div>
    </div>
  )
}
