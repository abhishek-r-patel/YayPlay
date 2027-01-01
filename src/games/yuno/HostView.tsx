import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Clock3, Play, Square, Trophy, UserMinus, Wifi, WifiOff } from 'lucide-react'
import { TableScene } from '../../platform/components/three/TableScene'
import { ViewToggle } from '../../platform/components/three/SceneBoard'
import { useBoardView } from '../../platform/lib/boardView'
import { PlayerAvatar } from '../../platform/components/lobby/PlayerAvatar'
import { CardFace } from './CardFace'
import { cardName } from './cardArt'
import type { Card, PublicGame } from './types'
import { TARGET_SCORE } from './types'
import { ThemeControl } from '../../platform/components/ThemeControl'

type Props = {
  game: PublicGame
  connected?: boolean
  transitioning?: boolean
  onEnd: () => void
  onBackToLobby: () => void
  onNextRound?: () => void
  showControls?: boolean
  showThemeControl?: boolean
  roomCode?: string
}

export default function HostView({
  game, connected = true, transitioning = false, onEnd, onBackToLobby, onNextRound,
  showControls = true, showThemeControl = true, roomCode,
}: Props) {
  const [failed, setFailed] = useState(false)
  const view = useBoardView()
  const flat = failed || view === '2d' || view === '2d-auto'
  const [now, setNow] = useState(Date.now())
  const previousSnapshot = useRef({ gameId: game.gameId, round: game.round, topCardId: game.topCard.id, current: game.current })
  const [lastAction, setLastAction] = useState<{ playerId: string; card: Card } | null>(null)
  useEffect(() => {
    if (game.phase !== 'challenge' && game.turnDeadline === null) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [game.phase, game.challengeDeadline, game.turnDeadline])
  useEffect(() => {
    const previous = previousSnapshot.current
    if (previous.gameId !== game.gameId || previous.round !== game.round) {
      setLastAction(null)
    } else if (previous.topCardId !== game.topCard.id) {
      const actor = game.players[previous.current]
      if (actor) setLastAction({ playerId: actor.id, card: game.topCard })
    } else if (previous.current !== game.current) {
      setLastAction(null)
    }
    previousSnapshot.current = {
      gameId: game.gameId,
      round: game.round,
      topCardId: game.topCard.id,
      current: game.current,
    }
  }, [game.current, game.gameId, game.players, game.round, game.topCard])
  const winner = game.players.find((player) => player.id === game.winnerId)
  const roundWinner = game.players.find((player) => player.id === game.roundWinnerId)
  const challengePlayer = game.players.find((player) => player.id === game.challengePlayerId)
  const focusIndex = challengePlayer
    ? game.players.findIndex((player) => player.id === challengePlayer.id)
    : game.current
  const focused = game.players[focusIndex]
  const label = (id: string) => game.players.find((player) => player.id === id)?.name ?? 'Player'
  const turnNeighbor = (offset: -1 | 1) => {
    for (let distance = 1; distance <= game.players.length; distance++) {
      const index = (focusIndex + game.direction * offset * distance + game.players.length * 2) % game.players.length
      const player = game.players[index]
      if (player && game.eligiblePlayerIds.includes(player.id) && !game.dqPlayerIds.includes(player.id)) return player
    }
    return null
  }
  const lastActor = lastAction
    ? game.players.find((player) => player.id === lastAction.playerId) ?? null
    : null
  const previousPlayer = lastActor ?? turnNeighbor(-1)
  const nextPlayer = turnNeighbor(1)
  const scoreOrder = [...game.players]
    .filter((player) => !game.dqPlayerIds.includes(player.id))
    .sort((left, right) => (game.scores[right.id] ?? 0) - (game.scores[left.id] ?? 0))
  let position = 1
  const deadline = game.phase === 'challenge' ? game.challengeDeadline : game.turnDeadline
  const secondsLeft = typeof deadline === 'number' && Number.isFinite(deadline)
    ? Math.max(0, Math.ceil((deadline - now) / 1000))
    : null
  const formatLabel = game.matchFormat === 'quick-game'
    ? 'Quick game'
    : game.matchFormat === 'full-podium'
      ? 'Full podium'
      : `First to ${TARGET_SCORE}`
  if (game.phase === 'round-ended' || game.phase === 'finished') {
    const finishedTitle = !winner
      ? 'The game ended without a winner'
      : game.matchFormat === 'quick-game'
        ? `${label(winner.id)} wins the match!`
        : game.matchFormat === 'full-podium'
          ? `${label(winner.id)} wins 1st place!`
          : `${label(winner.id)} reaches ${TARGET_SCORE}!`
    const finishedSubtitle = game.matchFormat === 'quick-game'
      ? 'Single-round Quick Game complete.'
      : game.matchFormat === 'full-podium'
        ? 'Full podium standings are final.'
        : `First to ${TARGET_SCORE} points wins the match.`
    return <section className="host-game">
      {showThemeControl && <div className="result-theme-control"><ThemeControl /></div>}
      <div className="podium">
        <Trophy className="podium-trophy" aria-hidden="true" />
        <span className="eyebrow">{game.phase === 'finished' ? 'FINAL STANDINGS' : `ROUND ${game.round} COMPLETE`}</span>
        <h1 className="podium-title">{game.walkover
          ? `${winner ? label(winner.id) : 'Player'} wins by walkover`
          : game.phase === 'finished'
            ? finishedTitle
            : `${roundWinner ? label(roundWinner.id) : 'Player'} wins the round!`}</h1>
        <p className="podium-subtitle">{game.phase === 'finished'
          ? finishedSubtitle
          : !game.walkover && roundWinner
            ? `${label(roundWinner.id)} earns ${game.roundPoints} points.`
            : 'The round has ended.'}</p>
        <section className="round-standings" aria-label="Current match standings">
          <ol>{scoreOrder.map((player, index) => {
            if (index > 0 && game.scores[player.id] !== game.scores[scoreOrder[index - 1]!.id]) position = index + 1
            return <li key={player.id}>
              <span className={`result-rank rank-${position}`}>{position}</span>
              <PlayerAvatar avatarId={player.avatarId} color={player.color} name={player.name} />
              <strong>{label(player.id)}</strong>
              <span>{game.scores[player.id] ?? 0} <small>pts</small></span>
            </li>
          })}</ol>
        </section>
        {game.dqPlayerIds.length > 0 && <p>DQ: {game.dqPlayerIds.map((id) => label(id)).join(', ')}</p>}
        <div className="podium-actions">
          {game.phase === 'round-ended'
            ? onNextRound && <button type="button" className="button button-primary" disabled={!connected || transitioning} onClick={onNextRound}><Play aria-hidden="true" />{transitioning ? 'Starting…' : 'Next round'}</button>
            : showControls && <button type="button" className="button button-primary" disabled={!connected || transitioning} onClick={onBackToLobby}><ArrowLeft aria-hidden="true" />Choose another game</button>}
        </div>
      </div>
    </section>
  }
  return <section className="host-game host-game-active">
    <header className="game-stage-header">
      <div className="game-stage-brand">
        <span className="brand-mark">YP</span>
        <strong>yUno</strong>
        {roomCode && <span className="stage-room-code" aria-label={`Room code ${roomCode}`}>{roomCode}</span>}
      </div>
      <div className="game-round-label">Round {game.round}<strong>{formatLabel}</strong></div>
      <div className="game-stage-tools">
      {secondsLeft !== null ? <div className={`turn-countdown ${secondsLeft <= 5 ? 'turn-countdown-urgent' : ''}`}
        role="timer" aria-label={`${game.phase === 'challenge' ? 'Decision' : 'Turn'} time remaining`}>
        <Clock3 aria-hidden="true" />
        <span>{game.phase === 'challenge' ? 'DECISION' : 'TURN'}</span>
        <strong>{secondsLeft}</strong>
        <span>SEC</span>
      </div> : <div className="game-stage-open">No turn timer</div>}
        {showThemeControl && <ThemeControl />}
      </div>
    </header>

    {failed && <p role="alert" className="notice">3D is unavailable. Showing the accessible 2D board instead.</p>}
    <div className="game-stage">
      <aside className="turn-player turn-player-previous" aria-label="Previous player">
        <span className="turn-player-label"><ChevronLeft aria-hidden="true" />Previous</span>
        {previousPlayer ? <>
          <PlayerAvatar avatarId={previousPlayer.avatarId} color={previousPlayer.color}
            name={previousPlayer.name} className="turn-player-avatar" />
          <strong>{previousPlayer.name}</strong>
          <span>{game.counts[previousPlayer.id]} cards</span>
          {lastAction && lastActor?.id === previousPlayer.id && <div className="previous-action-card"
            role="img" aria-label={`${lastActor.name} played ${cardName(lastAction.card)}`}>
            <CardFace card={lastAction.card} />
          </div>}
        </> : <span>Waiting</span>}
      </aside>

      <div className="game-stage-center">
        <div className="current-turn-copy">
          <span>{game.phase === 'challenge' ? 'Decision for' : 'Your move'}</span>
          <h1>{focused?.name ?? 'Player'}</h1>
          <p role="status">
            {game.phase === 'challenge'
              ? 'Accept the four-card draw or challenge'
              : game.phase === 'opening'
                ? 'Choose the opening Wild color'
                : game.phase === 'draw-choice'
                  ? 'Play the drawn card or keep it'
                  : 'Match the color, number or action'}
          </p>
        </div>
        <div className="table-area"><div key={`${game.gameId}-${game.round}-${game.topCard.id}`}
          className={['draw2', 'wild4', 'reverse'].includes(game.topCard.kind) ? 'table-deal table-impact' : 'table-deal'}
          role="img" aria-label={`Top card: ${cardName(game.topCard)}`}>
          {!flat ? <TableScene game={game} onFailure={() => setFailed(true)} /> :
            <div className="table-card-fallback-3d" aria-hidden="true">
              <div className="table-fallback-deck">yUno</div>
              <div className="table-card-fallback"><CardFace card={game.topCard} /></div>
            </div>}
        </div>{!failed && <ViewToggle flat={flat} />}</div>
        <div className="last-move-copy">
          {lastAction && lastActor
            ? <><strong>{lastActor.name}</strong><span>just played</span><b>{cardName(lastAction.card)}</b></>
            : <span>Top card</span>}
        </div>
        <div className="game-direction">
          <span aria-hidden="true">{game.direction === 1 ? '↻' : '↺'}</span>
          {game.direction === 1 ? 'Clockwise' : 'Counter-clockwise'} · {game.activeColor} is active
        </div>
        {game.lastCardPlayerId && <p className="catch-callout">{label(game.lastCardPlayerId)} has one card</p>}
      </div>

      <aside className="turn-player turn-player-next" aria-label="Next player">
        <span className="turn-player-label">Next<ChevronRight aria-hidden="true" /></span>
        {nextPlayer ? <>
          <PlayerAvatar avatarId={nextPlayer.avatarId} color={nextPlayer.color}
            name={nextPlayer.name} className="turn-player-avatar" />
          <strong>{nextPlayer.name}</strong>
          <span>{game.counts[nextPlayer.id]} cards</span>
        </> : <span>Waiting</span>}
      </aside>
    </div>

    <div className="game-roster" aria-label="Players">
      {game.players.map((player) => <div key={player.id}
        className={player.id === focused?.id ? 'game-player game-player-current' : 'game-player'}>
        {player.id === focused?.id && <span className="current-player-tag">Current</span>}
        <PlayerAvatar avatarId={player.avatarId} color={player.color} name={player.name}
          className="game-player-avatar" />
        <span className="game-player-copy"><strong>{player.name}</strong><small>{game.counts[player.id]} cards · {game.scores[player.id] ?? 0} pts</small></span>
        <span className={`connection-icon ${game.dqPlayerIds.includes(player.id) ? 'connection-left' :
          player.connected ? 'connection-online' : 'connection-offline'}`}
          role="img"
          aria-label={game.dqPlayerIds.includes(player.id) ? 'Left the game' : player.connected ? 'Connected' : 'Disconnected'}
          title={game.dqPlayerIds.includes(player.id) ? 'Left the game' : player.connected ? 'Connected' : 'Disconnected'}>
          {game.dqPlayerIds.includes(player.id) ? <UserMinus aria-hidden="true" /> :
            player.connected ? <Wifi aria-hidden="true" /> : <WifiOff aria-hidden="true" />}
        </span>
      </div>)}
    </div>
    {!connected && <p className="notice" role="status">Reconnect the host before changing the game.</p>}
    {showControls && <div className="game-host-action">
      <button type="button" className="button button-secondary" disabled={!connected || transitioning}
        onClick={onEnd}><Square aria-hidden="true" />End game</button>
    </div>}
  </section>
}
