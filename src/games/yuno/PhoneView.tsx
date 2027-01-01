import { useEffect, useRef, useState } from 'react'
import { BellRing, Check, Clock3, Hand, ShieldAlert, X, Zap } from 'lucide-react'
import { CardHandPad } from '../../platform/components/controllers/CardHandPad'
import { playSound, triggerHaptic } from '../../platform/lib/sound'
import type { PrivateHand } from '../../platform/types/room'
import { CardFace } from './CardFace'
import { cardName, colorNames, colorSymbols } from './cardArt'
import { COLORS } from './types'
import type { Color, GameAction, PublicGame } from './types'

type Props = {
  game: PublicGame
  hand: PrivateHand | null
  playerId: string
  connected: boolean
  pending: boolean
  onAction: (action: GameAction) => void
}

const colorKeys = ['1', '2', '3', '4'] as const

export default function PhoneView({ game, hand, playerId, connected, pending, onAction }: Props) {
  const colorDialog = useRef<HTMLDialogElement>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (game.phase !== 'challenge' && game.turnDeadline === null) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [game.phase, game.challengeDeadline, game.turnDeadline])
  const player = game.players.find((entry) => entry.id === playerId)
  const current = game.players[game.current]
  const winner = game.players.find((entry) => entry.id === game.winnerId)
  const roundWinner = game.players.find((entry) => entry.id === game.roundWinnerId)
  const synchronized = hand?.gameId === game.gameId && hand.version === game.version
  const drawn = hand?.cards.find((card) => card.id === hand.drawnCardId) ?? null
  const canAct = connected && !pending && !!player?.connected && (
    game.phase === 'challenge'
      ? game.challengePlayerId === playerId
      : current?.id === playerId
  )
  const deadline = game.phase === 'challenge' ? game.challengeDeadline : game.turnDeadline
  const secondsLeft = typeof deadline === 'number' && Number.isFinite(deadline)
    ? Math.max(0, Math.ceil((deadline - now) / 1000))
    : null
  const canCatch = game.lastCardPlayerId !== null && game.lastCardPlayerId !== playerId && connected && !pending
  const isMyTurn = Boolean(player && canAct && (game.phase === 'turn' || game.phase === 'opening' || game.phase === 'challenge' || game.phase === 'draw-choice'))
  const wasMyTurn = useRef(false)
  const eligibleNeighbor = (offset: -1 | 1) => {
    for (let distance = 1; distance <= game.players.length; distance++) {
      const index = (game.current + game.direction * offset * distance + game.players.length * 2) % game.players.length
      const candidate = game.players[index]
      if (candidate && game.eligiblePlayerIds.includes(candidate.id) && !game.dqPlayerIds.includes(candidate.id)) return candidate
    }
    return null
  }
  const prevPlayer = eligibleNeighbor(-1)
  const nextPlayer = eligibleNeighbor(1)

  useEffect(() => {
    if (isMyTurn && !wasMyTurn.current) {
      playSound('yourTurn')
      triggerHaptic([35, 25, 35])
    }
    wasMyTurn.current = isMyTurn
  }, [isMyTurn])

  useEffect(() => {
    const baseTitle = document.title.replace(/^\(Your Turn\)\s+/, '')
    if (isMyTurn) {
      document.title = `(Your Turn) ${baseTitle}`
    } else {
      document.title = baseTitle
    }
    return () => {
      document.title = baseTitle
    }
  }, [isMyTurn])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      const key = event.key.toLowerCase()
      const colorIndex = colorKeys.indexOf(event.key as (typeof colorKeys)[number])
      if (colorIndex >= 0 && canAct && synchronized) {
        const picked = COLORS[colorIndex]
        if (!picked) return
        if (colorDialog.current?.open) {
          event.preventDefault()
          onAction({ type: 'play-drawn', color: picked })
          colorDialog.current.close()
          return
        }
        if (game.phase === 'opening' && current?.id === playerId) {
          event.preventDefault()
          onAction({ type: 'choose-color', color: picked })
          return
        }
      }
      if (document.querySelector('dialog[open]')) return
      if (key === 'd' && game.phase === 'turn' && canAct && synchronized) {
        event.preventDefault()
        onAction({ type: 'draw' })
      } else if (key === 'c' && connected && !pending) {
        if (game.lastCardPlayerId === playerId) {
          event.preventDefault()
          onAction({ type: 'call' })
        } else if (canCatch) {
          event.preventDefault()
          onAction({ type: 'catch' })
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [game.phase, game.lastCardPlayerId, canAct, synchronized, connected, pending, playerId, canCatch, current?.id, onAction])

  const finishedRankIndex = game.finishedOrder?.indexOf(playerId) ?? -1
  const ordinal = (rank: number) =>
    rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : `${rank}th`

  // Full podium ends in finishing order; the other formats end on points.
  const finalOrder = [...game.players].sort((a, b) => {
    const places = [a, b].map((entry) => entry.id === game.winnerId ? -1 : game.finishedOrder?.indexOf(entry.id) ?? -1)
    return a.id === game.winnerId ? -1 : b.id === game.winnerId ? 1
      : places[0]! >= 0 && places[1]! >= 0 ? places[0]! - places[1]!
        : (game.scores[b.id] ?? 0) - (game.scores[a.id] ?? 0)
  })

  const chooseOpening = (color: Color) => onAction({ type: 'choose-color', color })
  const playDrawn = (color?: Color) => {
    onAction(color ? { type: 'play-drawn', color } : { type: 'play-drawn' })
  }
  return <section className="phone-game">
    <div className="phone-game-status-col">
      {secondsLeft !== null && <div className={`phone-turn-countdown ${secondsLeft <= 5 ? 'turn-countdown-urgent' : ''}`}
        role="timer" aria-label={`${game.phase === 'challenge' ? 'Decision' : 'Turn'} time remaining`}>
        <Clock3 aria-hidden="true" />
        <span>{game.phase === 'challenge' ? 'DECISION' : 'TURN'} ENDS IN</span>
        <strong>{secondsLeft}</strong>
        <span>SEC</span>
      </div>}
      {finishedRankIndex >= 0 && game.phase !== 'finished' && (
        <p className="notice" role="status">
          <strong>You finished {ordinal(finishedRankIndex + 1)}!</strong> Watching the remaining players finish the podium.
        </p>
      )}
      <div className="phone-table-line">
        {player && game.phase !== 'round-ended' && game.phase !== 'finished' && (
          <div className="phone-mini-topcard" aria-hidden="true"><CardFace card={game.topCard} /></div>
        )}
        <p>Top card: <strong>{cardName(game.topCard)}</strong><br />Color now: <strong>{game.activeColor}</strong> · Round {game.round} · {game.scores[playerId] ?? 0} points</p>
      </div>
      <div className="laptop-turn-rail" aria-label="Turn order">
        <div><span>Previous</span><strong>{prevPlayer?.name ?? '—'}</strong><small>{prevPlayer ? `${game.counts?.[prevPlayer.id] ?? 0} cards` : ''}</small></div>
        <div className="is-current"><span>Current</span><strong>{current?.name ?? '—'}</strong><small>{current ? `${game.counts?.[current.id] ?? 0} cards` : ''}</small></div>
        <div><span>Next</span><strong>{nextPlayer?.name ?? '—'}</strong><small>{nextPlayer ? `${game.counts?.[nextPlayer.id] ?? 0} cards` : ''}</small></div>
      </div>
      <p className="laptop-shortcuts" aria-label="Keyboard shortcuts">
        Keys: <kbd>←</kbd><kbd>→</kbd> select · <kbd>Enter</kbd> play · <kbd>D</kbd> draw · <kbd>C</kbd> call/catch · <kbd>1</kbd>–<kbd>4</kbd> wild
      </p>
    </div>
    <div className="phone-game-hand-col">
    {isMyTurn && (
      <div className="yp-your-turn-banner" role="alert">
        <Zap aria-hidden="true" />
        <strong>YOUR TURN!</strong>
      </div>
    )}

    {hand?.challengeReveal && <section className="challenge-reveal" role="dialog" aria-label="Private challenge reveal">
      <span className="eyebrow">PRIVATE REVEAL · ONLY YOU CAN SEE THIS</span>
      <h2>{hand.challengeReveal.outcome === 'guilty' ? 'Challenge correct' : 'Challenge incorrect'}</h2>
      <p>{hand.challengeReveal.challengedPlayerId === playerId
        ? 'Your played-hand snapshot is shown below.'
        : 'This is the challenged player’s hand just before penalties were applied.'}</p>
      <div className="reveal-card-list">{hand.challengeReveal.cards.map((card) =>
        <span key={card.id}>{card.color ?? 'Wild'} {card.kind === 'number' ? card.value : card.kind}</span>)}</div>
      <button type="button" className="button button-secondary" disabled={pending}
        onClick={() => onAction({ type: 'dismiss-challenge' })}><X aria-hidden="true" />Dismiss private hand</button>
    </section>}

    {game.phase === 'finished' ? <section className={`result-card ${winner?.id === playerId ? 'is-good' : 'is-even'}`} role="status" aria-label="Final result">
      <div>
        <span className="result-sign" aria-hidden="true">{winner?.id === playerId ? '🏆' : '🎉'}</span>
        <h2>{winner?.id === playerId ? 'You won!' : winner ? `${winner.name} wins!` : 'The game ended without a winner.'}</h2>
        <p>The host picks what’s next.</p>
      </div>
      <ol>{finalOrder.map((entry, index) => <li key={entry.id} className={entry.id === playerId ? 'is-me' : ''}>
        <span>{ordinal(index + 1)}</span><strong>{entry.name} · {game.scores[entry.id] ?? 0}</strong>
      </li>)}</ol>
    </section> :
      game.phase === 'round-ended' ? <section className={`phone-round-result ${roundWinner?.id === playerId ? 'phone-round-winner' : 'phone-round-other'}`}
        role="status">
          <span className="phone-round-rank">{roundWinner?.id === playerId ? 'YOU WON' : 'ROUND COMPLETE'}</span>
          <h2>{roundWinner?.id === playerId
            ? 'You won the round!'
            : `${roundWinner?.name ?? 'Another player'} won this round.`}</h2>
          <p>{roundWinner?.id === playerId
            ? `You earned ${game.roundPoints} points.`
            : `${roundWinner?.name ?? 'The winner'} earned ${game.roundPoints} points.`}</p>
          <strong>{game.scores[playerId] ?? 0} / 500 points</strong>
          <p className="phone-round-next">The host starts the next deal.</p>
        </section> :
        !player ? <p role="status">Watching · {current?.name ?? 'Player'}’s turn</p> :
          !synchronized ? <p role="status">Syncing your cards…</p> :
            game.phase === 'opening' && current?.id === playerId ? <section className="phone-decision">
            <h2>Choose the opening color</h2>
            <div className="hand-actions">{COLORS.map((color, index) =>
              <button type="button" className={`button card-${color}`} key={color} disabled={!canAct}
                onClick={() => chooseOpening(color)}>{colorSymbols[color]} {colorNames[color]} <span className="shortcut-hint" aria-hidden="true">({index + 1})</span></button>)}</div>
          </section> :
            game.phase === 'challenge' && game.challengePlayerId === playerId ? <section className="phone-decision">
              <ShieldAlert aria-hidden="true" />
              <h2>Wild Draw Four</h2>
              <p>Accept four cards and miss the turn, or challenge the player.</p>
              <div className="hand-actions">
                <button type="button" className="button button-secondary" disabled={!canAct}
                  onClick={() => onAction({ type: 'accept-draw-four' })}><Hand aria-hidden="true" />Accept four</button>
                <button type="button" className="button button-primary" disabled={!canAct}
                  onClick={() => onAction({ type: 'challenge-draw-four' })}><ShieldAlert aria-hidden="true" />Challenge</button>
              </div>
              {canCatch && <button type="button" className="button button-primary" onClick={() => onAction({ type: 'catch' })}>
                <BellRing aria-hidden="true" />Catch missed call
              </button>}
            </section> :
              game.phase === 'draw-choice' && current?.id === playerId ? <section className="phone-decision">
                <h2>You drew {drawn?.color ?? 'a Wild'} {drawn?.kind === 'number' ? drawn.value : drawn?.kind}.</h2>
                <p>{game.drawnCardPlayable ? 'You may play it now or keep it.' : 'Keep it and end your turn.'}</p>
                <div className="hand-actions">
                  <button type="button" className="button button-primary" disabled={!canAct || !game.drawnCardPlayable || pending}
                    onClick={() => drawn?.color === null ? colorDialog.current?.showModal() : playDrawn()}>
                    <Check aria-hidden="true" />Play drawn card
                  </button>
                  <button type="button" className="button button-secondary" disabled={!canAct || pending}
                    onClick={() => onAction({ type: 'keep-drawn' })}>Keep it</button>
                </div>
                <dialog ref={colorDialog} className="color-dialog" aria-labelledby="drawn-color-dialog-title">
                  <h2 id="drawn-color-dialog-title">Choose the next color</h2>
                  <div className="color-options">{COLORS.map((color, index) =>
                    <button type="button" key={color} className={`color-choice card-${color}`}
                      onClick={() => { playDrawn(color); colorDialog.current?.close() }}>{colorSymbols[color]} {colorNames[color]} <span className="shortcut-hint" aria-hidden="true">({index + 1})</span></button>)}</div>
                  <button type="button" className="button button-secondary" onClick={() => colorDialog.current?.close()}>
                    <X aria-hidden="true" />Cancel
                  </button>
                </dialog>
              </section> :
                <CardHandPad
                    cards={hand.cards}
                    playableCardIds={hand.playableCardIds}
                    isTurn={game.phase === 'turn' && current?.id === playerId}
                    waitingFor={current?.name ?? null}
                    canCall={game.lastCardPlayerId === playerId}
                    canCatch={game.lastCardPlayerId !== null && game.lastCardPlayerId !== playerId}
                    connected={connected && player.connected}
                    pending={pending}
                    onPlay={(cardId, color) => onAction(color ? { type: 'play', cardId, color } : { type: 'play', cardId })}
                    onDraw={() => onAction({ type: 'draw' })}
                    onCall={() => onAction({ type: 'call' })}
                    onCatch={() => onAction({ type: 'catch' })}
                  />}
    {game.lastCardPlayerId && game.lastCardPlayerId !== playerId && <p role="status">
      <BellRing aria-hidden="true" /> Catch {game.players.find((entry) => entry.id === game.lastCardPlayerId)?.name ?? 'that player'} before the next player’s first valid move.
    </p>}
    </div>
  </section>
}
