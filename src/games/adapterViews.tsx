import { lazy, Suspense, useEffect, useRef } from 'react'
import { Zap } from 'lucide-react'
import { ConfettiBurst } from '../platform/components/ConfettiBurst'
import type { RoomStanding } from '../platform/types/room'
import type { GenericPrivateState, GenericPublicState } from './adapter'
import { isLocalPlayersTurn, myMatchResult, myRoundResult, ordinal, placeOf, turnOrder } from './gameInfo'
import type { PlayerResult } from './gameInfo'
import { Countdown } from './layout'
import { findGame } from './registry'
import { useGameSounds } from './useGameSounds'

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
const TambolaHost = lazy(() => import('./tambola/HostView'))
const TambolaPhone = lazy(() => import('./tambola/PhoneView'))
const CityMaharajaHost = lazy(() => import('./city-maharaja/HostView'))
const CityMaharajaPhone = lazy(() => import('./city-maharaja/PhoneView'))
const GUESSING_GAMES = ['doodle-dash', 'shape-and-guess']

export function GenericHostView({ game, onHostAction, standings = [] }: {
  game: GenericPublicState
  onHostAction?: (action: unknown) => void
  standings?: RoomStanding[]
}) {
  useGameSounds(game, null)
  // Guessing-game notices quote the secret word, which must not set off effects meant for game events.
  const note = GUESSING_GAMES.includes(game.gameKey) ? '' : String(game.data.notice ?? game.data.lastMove ?? '').toLowerCase()
  const isWin = game.phase === 'finished' && (game.winnerId !== null || game.data.teamWon === true)
  const isSpark = !isWin && /ladder|captured|reached home|blackjack|doubles down|splits|unlocked|completed \d+ box|snapped!|hit & sunk/.test(note)
  const isShake = /snake|bust|forfeited|boom|impact|wrong|eliminated|bluffing!|drank the poisoned|got the poison/.test(note)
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
      case 'tambola': return <TambolaHost game={game} onHostAction={onHostAction} />
      case 'city-maharaja': return <CityMaharajaHost game={game} />
      default: return <p role="alert">Unknown game: {game.gameKey}</p>
    }
  })()
  const wins = [...standings].filter((entry) => entry.wins > 0).sort((a, b) => b.wins - a.wins).slice(0, 5)
  return (
    <div ref={hostRef} className="generic-game-host">
      <ConfettiBurst
        active={isWin || isSpark}
        kind={isWin ? 'win' : 'spark'}
        burstKey={isWin ? `${game.gameId}-win` : `${game.gameId}-v${game.version}`}
      />
      <Suspense fallback={<p role="status">Loading game board…</p>}>{view}</Suspense>
      {game.phase === 'finished' && wins.length > 0 ? (
        <p className="room-wins">Room wins: {wins.map((entry) => `${entry.name} ${entry.wins}`).join(' · ')}</p>
      ) : null}
    </div>
  )
}

/** The phone's end-of-match screen: your own result first, then everyone's places. */
function MatchOver({ game, playerId }: { game: GenericPublicState; playerId: string }) {
  const result = myMatchResult(game, playerId)
  const places = game.places
    ? game.players.map((player) => ({ player, place: placeOf(game, player.id) })).sort((a, b) => (a.place ?? 99) - (b.place ?? 99))
    : []
  return (
    <section className={`result-card is-${result.tone}`} role="status" aria-label="Final result">
      <div>
        <span className="result-sign" aria-hidden="true">{result.tone === 'good' ? '🏆' : '🎉'}</span>
        <h2>{result.title}</h2>
        <p>The host picks what’s next.</p>
      </div>
      {places.length > 1 ? (
        <ol>
          {places.map(({ player, place }) => (
            <li key={player.id} className={player.id === playerId ? 'is-me' : ''}>
              <span>{place ? ordinal(place) : 'Out'}</span><strong>{player.name}</strong>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  )
}

function RoundOver({ game, playerId, result }: { game: GenericPublicState; playerId: string; result: PlayerResult }) {
  const total = (game.data.scores as Record<string, number> | undefined)?.[playerId]
  return (
    <section className={`result-card is-${result.tone}`} role="status" aria-label="Round result">
      <div>
        <span className="result-sign" aria-hidden="true">{result.tone === 'good' ? '✓' : '✗'}</span>
        <h2>{result.title}</h2>
        {typeof game.data.notice === 'string' ? <p>{game.data.notice}</p> : null}
        {total !== undefined ? <p>You have <strong>{total}</strong> points</p> : null}
      </div>
    </section>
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
  useGameSounds(game, playerId)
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
      case 'tambola': return <TambolaPhone game={game} privateState={privateState} playerId={playerId} disabled={disabled} onAction={onAction} />
      case 'city-maharaja': return <CityMaharajaPhone game={game} playerId={playerId} disabled={disabled} onAction={onAction} />
      default: return <p role="alert">Unknown game: {game.gameKey}</p>
    }
  })()
  const current = turnOrder(game).current
  const result = game.nextRound ? myRoundResult(game, playerId) : null
  const finished = game.phase === 'finished'
  // Make 21 keeps the cards in sight, so the result sits above them instead of replacing them.
  const keepsView = game.gameKey === 'make-21'
  return (
    <div className={`generic-phone-shell${myTurn ? ' is-my-turn' : ''}`}>
      <div className="phone-now">
        {myTurn ? (
          <p className="yp-your-turn-banner" role="alert"><Zap aria-hidden="true" /><strong>YOUR TURN!</strong></p>
        ) : (
          <p>{finished ? 'Game over' : game.nextRound ? 'Round over' : current ? `${current.name}’s turn` : findGame(game.gameKey)?.name}</p>
        )}
        {game.gameKey === 'bomb-defuse' || game.gameKey === 'tambola' ? null : <Countdown game={game} />}
      </div>
      {finished ? <MatchOver game={game} playerId={playerId} />
        : result && !keepsView ? <RoundOver game={game} playerId={playerId} result={result} />
          : <>
            {result ? <p className={`round-flash is-${result.tone}`} role="status">{result.title}</p> : null}
            <Suspense fallback={<p role="status">Loading controller…</p>}>{view}</Suspense>
          </>}
    </div>
  )
}