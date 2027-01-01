import { Children, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Clock3 } from 'lucide-react'
import { PlayerAvatar } from '../platform/components/lobby/PlayerAvatar'
import type { GamePlayer, GenericPublicState } from './adapter'
import { matchHeadline, ordinal, placeOf, timeLeft, turnOrder } from './gameInfo'
import { useSecondsLeft } from './useSecondsLeft'

/** A box of fixed shape, as large as the space around it allows. */
export function Fit({ ratio = 1, children }: { ratio?: number; children: ReactNode }) {
  return <div className="fit" style={{ '--ratio': ratio } as CSSProperties}>{children}</div>
}

/** The column count that gives equal tiles the most room. Full rows win when the tiles are nearly as big. */
export function bestColumns(count: number, width: number, height: number, ratio: number, gap: number): { columns: number; size: number } {
  let best = { columns: 1, size: 0 }
  let bestScore = 0
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns)
    const size = Math.min((width - gap * (columns - 1)) / columns, ((height - gap * (rows - 1)) / rows) * ratio)
    const score = count % columns === 0 ? size * 1.15 : size
    if (score > bestScore) {
      best = { columns, size }
      bestScore = score
    }
  }
  return best
}

/** Lays out same-shaped tiles so that all of them show at once, as large as possible. */
export function FitTiles({ ratio = 1, max = Infinity, gap = 8, label, children }: {
  ratio?: number
  /** Widest a tile may grow, in pixels. */
  max?: number
  gap?: number
  label?: string
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const count = Children.count(children)
  const [space, setSpace] = useState<{ width: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setSpace({ width: el.clientWidth, height: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const { columns, size } = bestColumns(count, space?.width ?? 340, space?.height ?? 400, ratio, gap)
  const width = Math.floor(Math.min(size, max))
  return (
    <div ref={box} className="fit-tiles" role={label ? 'group' : undefined} aria-label={label}>
      <div className="fit-tiles-grid" style={{
        gap, gridTemplateColumns: `repeat(${columns}, ${width}px)`, gridAutoRows: `${Math.floor(width / ratio)}px`,
      }}>{children}</div>
    </div>
  )
}

export function Countdown({ game }: { game: GenericPublicState }) {
  const ms = timeLeft(game)
  const seconds = useSecondsLeft(ms ?? 0)
  if (ms === null) return null
  const text = seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : String(seconds)
  return (
    <p className={`countdown${seconds <= 5 && !game.nextRound ? ' urgent' : ''}`} role="timer"
      aria-label={game.nextRound ? `Next round in ${seconds} seconds` : `${seconds} seconds left`}>
      <Clock3 aria-hidden="true" />{game.nextRound ? <span>Next round</span> : null}<strong>{text}</strong>
    </p>
  )
}

export type StageScore = {
  value: ReactNode
  detail?: ReactNode
  /** Lit up. Defaults to the player whose turn it is. */
  active?: boolean
  out?: boolean
  /** Replaces the avatar colour where the game gives each seat its own colour or sign. */
  sign?: ReactNode
}

/** The shared-screen layout for every game: title and clock, the board, and the players beside it. */
export function GameStage({ game, label, title, status, notice, score, timer = true, children }: {
  game: GenericPublicState
  label: string
  title: ReactNode
  status: ReactNode
  notice?: ReactNode
  score: (player: GamePlayer, index: number) => StageScore
  timer?: boolean
  children: ReactNode
}) {
  const finished = game.phase === 'finished'
  const { current, next } = turnOrder(game)
  const rows = game.players.map((player, index) => ({ player, place: placeOf(game, player.id), ...score(player, index) }))
  if (finished && game.places) rows.sort((a, b) => (a.place ?? 99) - (b.place ?? 99))
  return (
    <section className={`stage stage-${game.gameKey}`} aria-label={label}>
      <header className="stage-head">
        <h2>{title}</h2>
        <p className="stage-status" role="status">{finished ? 'Game over' : status}</p>
        {timer ? <Countdown game={game} /> : null}
      </header>
      <div className="stage-main">
        {finished ? <p className={`stage-winner${game.winnerId || game.data.teamWon === true ? '' : ' is-plain'}`} role="status">{matchHeadline(game)}</p> : null}
        <div className="stage-board">{children}</div>
      </div>
      <ol className="stage-scores" aria-label="Players">
        {rows.map(({ player, place, value, detail, active, out, sign }) => {
          const lit = finished ? place === 1 || player.id === game.winnerId : active ?? player.id === current?.id
          return (
            <li key={player.id} className={`generic-score-chip${lit ? ' active' : ''}${out ? ' eliminated' : ''}`}>
              {sign ?? <PlayerAvatar avatarId={player.avatarId} color={player.color} name={player.name} />}
              <span className="stage-name">
                <strong>{player.name}</strong>
                {detail ? <small>{detail}</small>
                  : player.id === current?.id ? <small>Playing now</small>
                    : player.id === next?.id ? <small>Next</small> : null}
              </span>
              <span className="stage-value">{finished && place ? <small>{ordinal(place)}</small> : null}{value}</span>
            </li>
          )
        })}
      </ol>
      {notice ? <p className="stage-notice" role="status">{notice}</p> : null}
    </section>
  )
}

/** The phone layout for every game: a short heading, the board as large as possible, then the buttons. */
export function PhonePad({ label, title, info, notice, board, children }: {
  label: string
  title: ReactNode
  info?: ReactNode
  notice?: ReactNode
  board?: ReactNode
  children?: ReactNode
}) {
  return (
    <section className={`pad${board ? ' has-board' : ''}`} aria-label={label}>
      <header className="pad-head"><strong>{title}</strong>{info ? <span>{info}</span> : null}</header>
      {board ? <div className="pad-board">{board}</div> : null}
      {children ? <div className="pad-controls">{children}</div> : null}
      {notice ? <p className="pad-notice" role="status">{notice}</p> : null}
    </section>
  )
}
