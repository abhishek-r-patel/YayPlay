import { useMemo, useState } from 'react'
import type { GenericPrivateState, GenericPublicState } from '../adapter'
import { PhonePad } from '../layout'
import { useSecondsLeft } from '../useSecondsLeft'
import { timeLeft } from '../gameInfo'
import type { TambolaData } from './TambolaBoard'
import type { TambolaTicket } from './logic'

function marksKey(gameId: string, playerId: string): string {
  return `yayplay.tambola.marks.${gameId}.${playerId}`
}

function savedMarks(key: string): number[] | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    const value = JSON.parse(raw) as unknown
    return Array.isArray(value) ? value.filter((item): item is number => typeof item === 'number') : []
  } catch {
    return null
  }
}

export default function TambolaPhoneView({
  game, privateState, playerId, disabled, onAction,
}: {
  game: GenericPublicState
  privateState: GenericPrivateState | null
  playerId: string
  disabled: boolean
  onAction: (payload: unknown) => void
}) {
  const data = game.data as TambolaData
  const privateData = (privateState?.data ?? {}) as { tickets?: TambolaTicket[]; autoMark?: boolean }
  const tickets = privateData.tickets ?? []
  const key = useMemo(() => marksKey(game.gameId, playerId), [game.gameId, playerId])
  const [marks, setMarks] = useState<number[]>(() => savedMarks(key) ?? [...data.called])
  const [ticketIndex, setTicketIndex] = useState(0)
  const [tapNotice, setTapNotice] = useState('')
  const ticket = tickets[ticketIndex]
  const called = useMemo(() => new Set(data.called), [data.called])
  const marked = privateData.autoMark ? called : new Set(marks)
  const seconds = useSecondsLeft(timeLeft(game) ?? 0)
  const blocked = data.blockedThrough[playerId] !== undefined && data.called.length <= data.blockedThrough[playerId]!
  const toggle = (number: number) => {
    if (!called.has(number)) {
      setTapNotice(`Not called yet: ${number}.`)
      return
    }
    setTapNotice('')
    const next = marked.has(number) ? marks.filter((value) => value !== number) : [...marks, number]
    setMarks(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* Storage is optional. */ }
  }

  return (
    <PhonePad
      label="Tambola ticket"
      title={data.currentNumber ? `Called: ${data.currentNumber}` : 'Your ticket'}
      info={data.paused ? 'Paused' : <span className="tambola-calm-timer" role="timer" aria-label={`Next number in ${seconds} seconds`}>{seconds}s</span>}
      notice={tapNotice || (blocked ? 'Take a breath. You can claim after two more numbers.' : data.notice)}
      board={ticket ? (
        <div className="tambola-ticket" role="grid" aria-label={`Ticket ${ticketIndex + 1}. ${data.called.length} numbers called`}>
          {ticket.flatMap((row, rowIndex) => row.map((number, colIndex) => (
            number === null ? <span key={`${rowIndex}-${colIndex}`} className="empty" /> :
              <button
                key={`${rowIndex}-${colIndex}`}
                type="button"
                className={marked.has(number) ? 'marked' : ''}
                disabled={disabled}
                aria-label={`${number}${called.has(number) ? marked.has(number) ? ', marked' : ', called, not marked' : ', not called yet'}`}
                onClick={() => toggle(number)}
              >{number}</button>
          )))}
        </div>
      ) : <p role="alert">Your ticket is not available yet.</p>}
    >
      {tickets.length > 1 ? (
        <div className="choice-row" role="tablist" aria-label="Tickets">
          {tickets.map((_, index) => (
            <button key={index} type="button" className={`button ${index === ticketIndex ? 'button-primary' : 'button-secondary'}`}
              role="tab" aria-selected={index === ticketIndex} onClick={() => setTicketIndex(index)}>
              Ticket {index + 1}
            </button>
          ))}
        </div>
      ) : null}
      <div className="tambola-claims" aria-label="Prize claims">
        {data.prizes.map((prize) => {
          const won = prize.winnerIds.length > 0
          const open = prize.open.includes(playerId)
          return (
            <button
              key={prize.id}
              type="button"
              className={`button ${won ? 'button-secondary' : 'button-primary'}`}
              disabled={disabled || blocked || won || open || data.paused || !prize.available}
              onClick={() => onAction({ type: 'claim', prize: prize.id, callCount: data.called.length })}
            >
              <span>{prize.label}</span><small>{won ? 'Won' : open ? 'Claim open' : `${prize.points} pts`}</small>
            </button>
          )
        })}
      </div>
    </PhonePad>
  )
}
