import { lazy, Suspense } from 'react'
import { ConfettiBurst } from '../platform/components/ConfettiBurst'
import { TurnStrip } from '../platform/components/TurnStrip'
import type { GenericPrivateState, GenericPublicState } from './adapter'

const NoughtsHost = lazy(() => import('./noughts-and-crosses/HostView'))
const NoughtsPhone = lazy(() => import('./noughts-and-crosses/PhoneView'))
const FourHost = lazy(() => import('./four-in-a-row/HostView'))
const FourPhone = lazy(() => import('./four-in-a-row/PhoneView'))
const SnakesHost = lazy(() => import('./snakes-and-ladders/HostView'))
const SnakesPhone = lazy(() => import('./snakes-and-ladders/PhoneView'))
const Make21Host = lazy(() => import('./make-21/HostView'))
const Make21Phone = lazy(() => import('./make-21/PhoneView'))
const LudoHost = lazy(() => import('./ludo-blitz/HostView'))
const LudoPhone = lazy(() => import('./ludo-blitz/PhoneView'))
const ColourClashHost = lazy(() => import('./colour-clash/HostView'))
const ColourClashPhone = lazy(() => import('./colour-clash/PhoneView'))
const SimonHost = lazy(() => import('./simon-says/HostView'))
const SimonPhone = lazy(() => import('./simon-says/PhoneView'))
const QuizHost = lazy(() => import('./quiz-show/HostView'))
const QuizPhone = lazy(() => import('./quiz-show/PhoneView'))
const WordRushHost = lazy(() => import('./word-rush/HostView'))
const WordRushPhone = lazy(() => import('./word-rush/PhoneView'))
const FibHost = lazy(() => import('./fib-finder/HostView'))
const FibPhone = lazy(() => import('./fib-finder/PhoneView'))
const BombHost = lazy(() => import('./bomb-pass/HostView'))
const BombPhone = lazy(() => import('./bomb-pass/PhoneView'))
const MeteorHost = lazy(() => import('./hot-potato-meteor/HostView'))
const MeteorPhone = lazy(() => import('./hot-potato-meteor/PhoneView'))

export function GenericHostView({ game }: { game: GenericPublicState }) {
  const note = String(game.data.notice ?? game.data.lastMove ?? '').toLowerCase()
  const isWin = game.phase === 'finished' && game.winnerId !== null
  const isSpark = !isWin && /ladder|captured|reached home|blackjack|doubles down|splits|unlocked/.test(note)
  const isShake = /snake|bust|forfeited|boom|impact|wrong/.test(note)
  const currentIndex = typeof game.data.current === 'number'
    ? game.data.current
    : typeof game.data.activePlayerIndex === 'number'
      ? game.data.activePlayerIndex
      : -1
  const direction = game.data.direction === -1 ? -1 : 1
  const lastAction = typeof game.data.lastRoll === 'number' ? `Rolled ${game.data.lastRoll}` : null

  const view = (() => {
    switch (game.gameKey) {
      case 'noughts-and-crosses': return <NoughtsHost game={game} />
      case 'four-in-a-row': return <FourHost game={game} />
      case 'snakes-and-ladders': return <SnakesHost game={game} />
      case 'make-21': return <Make21Host game={game} />
      case 'ludo-blitz': return <LudoHost game={game} />
      case 'colour-clash': return <ColourClashHost game={game} />
      case 'simon-says': return <SimonHost game={game} />
      case 'quiz-show': return <QuizHost game={game} />
      case 'word-rush': return <WordRushHost game={game} />
      case 'fib-finder': return <FibHost game={game} />
      case 'bomb-pass': return <BombHost game={game} />
      case 'hot-potato-meteor': return <MeteorHost game={game} />
      default: return <p role="alert">Unknown game: {game.gameKey}</p>
    }
  })()
  return (
    <div className={`generic-game-host${isShake ? ' is-shake' : ''}`} key={isShake ? `s-${game.version}` : undefined}>
      <ConfettiBurst
        active={isWin || isSpark}
        kind={isWin ? 'win' : 'spark'}
        burstKey={isWin ? `${game.gameId}-win` : `${game.gameId}-${note}`}
      />
      <TurnStrip
        players={game.players}
        currentIndex={currentIndex}
        direction={direction}
        lastAction={lastAction}
        finished={game.phase === 'finished'}
      />
      <Suspense fallback={<p role="status">Loading game board…</p>}>{view}</Suspense>
    </div>
  )
}

export function GenericPhoneView({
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
  const view = (() => {
    switch (game.gameKey) {
      case 'noughts-and-crosses': return <NoughtsPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'four-in-a-row': return <FourPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'snakes-and-ladders': return <SnakesPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'make-21': return <Make21Phone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'ludo-blitz': return <LudoPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'colour-clash': return <ColourClashPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'simon-says': return <SimonPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'quiz-show': return <QuizPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'word-rush': return <WordRushPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'fib-finder': return <FibPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'bomb-pass': return <BombPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'hot-potato-meteor': return <MeteorPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      default: return <p role="alert">Unknown game: {game.gameKey}</p>
    }
  })()
  return <Suspense fallback={<p role="status">Loading controller…</p>}>{view}</Suspense>
}
