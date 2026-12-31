import { lazy, Suspense, useEffect, useRef } from 'react'
import { Zap } from 'lucide-react'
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
const CategoryCrunchHost = lazy(() => import('./category-crunch/HostView'))
const CategoryCrunchPhone = lazy(() => import('./category-crunch/PhoneView'))
const MemoryHost = lazy(() => import('./memory-match/HostView'))
const MemoryPhone = lazy(() => import('./memory-match/PhoneView'))
const DotsHost = lazy(() => import('./dots-and-boxes/HostView'))
const DotsPhone = lazy(() => import('./dots-and-boxes/PhoneView'))
const SnapHost = lazy(() => import('./snap/HostView'))
const SnapPhone = lazy(() => import('./snap/PhoneView'))
const PoisonHost = lazy(() => import('./pass-the-poison/HostView'))
const PoisonPhone = lazy(() => import('./pass-the-poison/PhoneView'))
const BattleshipsHost = lazy(() => import('./battleships/HostView'))
const BattleshipsPhone = lazy(() => import('./battleships/PhoneView'))
const BluffHost = lazy(() => import('./bluff-cheat/HostView'))
const BluffPhone = lazy(() => import('./bluff-cheat/PhoneView'))
const SneakHost = lazy(() => import('./sneak-peek/HostView'))
const SneakPhone = lazy(() => import('./sneak-peek/PhoneView'))
const DefuseHost = lazy(() => import('./bomb-defuse/HostView'))
const DefusePhone = lazy(() => import('./bomb-defuse/PhoneView'))
const GolfHost = lazy(() => import('./mini-golf-showdown/HostView'))
const GolfPhone = lazy(() => import('./mini-golf-showdown/PhoneView'))
const BumperHost = lazy(() => import('./bumper-blobs/HostView'))
const BumperPhone = lazy(() => import('./bumper-blobs/PhoneView'))
const DoodleHost = lazy(() => import('./doodle-dash/HostView'))
const DoodlePhone = lazy(() => import('./doodle-dash/PhoneView'))
const ShapeHost = lazy(() => import('./shape-and-guess/HostView'))
const ShapePhone = lazy(() => import('./shape-and-guess/PhoneView'))
const GUESSING_GAMES = ['doodle-dash', 'shape-and-guess']

export function GenericHostView({ game, onHostAction }: { game: GenericPublicState; onHostAction?: (action: unknown) => void }) {
  // Guessing-game notices quote the secret word, which must not set off effects meant for game events.
  const note = GUESSING_GAMES.includes(game.gameKey) ? '' : String(game.data.notice ?? game.data.lastMove ?? '').toLowerCase()
  const isWin = game.phase === 'finished' && (game.winnerId !== null || game.data.teamWon === true)
  const isSpark = !isWin && /ladder|captured|reached home|blackjack|doubles down|splits|unlocked|completed \d+ box|snapped!|hit & sunk/.test(note)
  const isShake = /snake|bust|forfeited|boom|impact|wrong|eliminated|bluffing!|drank the poisoned|got the poison/.test(note)
  const isBluffWindow = game.gameKey === 'bluff-cheat' && game.data.bluffOpen === true
  const currentIndex = isBluffWindow
    ? -1
    : typeof game.data.current === 'number'
      ? game.data.current
      : typeof game.data.activePlayerIndex === 'number'
        ? game.data.activePlayerIndex
        : -1
  const direction = game.data.direction === -1 ? -1 : 1
  const lastAction = typeof game.data.lastRoll === 'number' ? `Rolled ${game.data.lastRoll}` : null
  const skipIds = game.gameKey === 'snakes-and-ladders' && Array.isArray(game.data.finishedOrder)
    ? (game.data.finishedOrder as string[])
    : game.gameKey === 'mini-golf-showdown' ? (game.data.holedIds as string[]) : undefined

  const hostRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = hostRef.current
    if (!isShake || !el) return
    el.classList.remove('is-shake')
    void el.offsetWidth
    el.classList.add('is-shake')
  }, [isShake, game.version])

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
      case 'word-rush': return <WordRushHost game={game} onHostAction={onHostAction} />
      case 'fib-finder': return <FibHost game={game} />
      case 'bomb-pass': return <BombHost game={game} />
      case 'hot-potato-meteor': return <MeteorHost game={game} />
      case 'category-crunch': return <CategoryCrunchHost game={game} onHostAction={onHostAction} />
      case 'memory-match': return <MemoryHost game={game} />
      case 'dots-and-boxes': return <DotsHost game={game} />
      case 'snap': return <SnapHost game={game} />
      case 'pass-the-poison': return <PoisonHost game={game} />
      case 'battleships': return <BattleshipsHost game={game} />
      case 'bluff-cheat': return <BluffHost game={game} />
      case 'sneak-peek': return <SneakHost game={game} />
      case 'bomb-defuse': return <DefuseHost game={game} />
      case 'mini-golf-showdown': return <GolfHost game={game} />
      case 'bumper-blobs': return <BumperHost game={game} />
      case 'doodle-dash': return <DoodleHost game={game} />
      case 'shape-and-guess': return <ShapeHost game={game} />
      default: return <p role="alert">Unknown game: {game.gameKey}</p>
    }
  })()
  return (
    <div ref={hostRef} className="generic-game-host">
      <ConfettiBurst
        active={isWin || isSpark}
        kind={isWin ? 'win' : 'spark'}
        burstKey={isWin ? `${game.gameId}-win` : `${game.gameId}-v${game.version}`}
      />
      <TurnStrip
        players={game.players}
        currentIndex={currentIndex}
        direction={direction}
        lastAction={lastAction}
        finished={game.phase === 'finished'}
        skipIds={skipIds}
      />
      <Suspense fallback={<p role="status">Loading game board…</p>}>{view}</Suspense>
    </div>
  )
}

export function isLocalPlayersTurn(game: GenericPublicState, playerId: string): boolean {
  if (game.phase !== 'playing') return false
  if (game.gameKey === 'noughts-and-crosses' && game.data.roundPauseUntil != null) return false
  if (game.gameKey === 'bluff-cheat' && game.data.bluffOpen === true) return false
  if (game.gameKey === 'mini-golf-showdown' && game.data.stage !== 'aim') return false
  if (GUESSING_GAMES.includes(game.gameKey) && game.data.stage === 'reveal') return false
  if (game.gameKey === 'snakes-and-ladders') {
    const finishedOrder = Array.isArray(game.data.finishedOrder) ? game.data.finishedOrder : []
    if (finishedOrder.includes(playerId)) return false
  }
  if (
    (game.gameKey === 'bomb-pass' || game.gameKey === 'hot-potato-meteor') &&
    typeof game.data.holderId === 'string'
  ) {
    if (Array.isArray(game.data.aliveIds) && !game.data.aliveIds.includes(playerId)) return false
    return game.data.holderId === playerId
  }
  const currentIndex = typeof game.data.current === 'number'
    ? game.data.current
    : typeof game.data.activePlayerIndex === 'number'
      ? game.data.activePlayerIndex
      : -1
  if (currentIndex < 0) return false
  return game.players[currentIndex]?.id === playerId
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
  const myTurn = isLocalPlayersTurn(game, playerId)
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
      case 'category-crunch': return <CategoryCrunchPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'memory-match': return <MemoryPhone game={game} privateState={privateState} disabled={disabled} onAction={onAction} />
      case 'dots-and-boxes': return <DotsPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'snap': return <SnapPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'pass-the-poison': return <PoisonPhone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'battleships': return <BattleshipsPhone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'bluff-cheat': return <BluffPhone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'sneak-peek': return <SneakPhone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'bomb-defuse': return <DefusePhone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'mini-golf-showdown': return <GolfPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'bumper-blobs': return <BumperPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'doodle-dash': return <DoodlePhone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'shape-and-guess': return <ShapePhone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      default: return <p role="alert">Unknown game: {game.gameKey}</p>
    }
  })()
  return (
    <div className={`generic-phone-shell${myTurn ? ' is-my-turn' : ''}`}>
      {myTurn ? (
        <div className="yp-your-turn-banner" role="alert">
          <Zap aria-hidden="true" />
          <strong>YOUR TURN!</strong>
        </div>
      ) : null}
      <Suspense fallback={<p role="status">Loading controller…</p>}>{view}</Suspense>
    </div>
  )
}
