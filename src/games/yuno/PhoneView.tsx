import { useRef } from 'react'
import { BellRing, Check, Hand, ShieldAlert, X } from 'lucide-react'
import { CardHandPad } from '../../platform/components/controllers/CardHandPad'
import type { PrivateHand } from '../../platform/types/room'
import { COLORS } from './types'
import type { Color, GameAction, PublicGame } from './types'
import { YunoGuide } from './YunoGuide'

type Props = {
  game: PublicGame
  hand: PrivateHand | null
  playerId: string
  connected: boolean
  pending: boolean
  onAction: (action: GameAction) => void
}

const colorNames: Record<Color, string> = { red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' }

export default function PhoneView({ game, hand, playerId, connected, pending, onAction }: Props) {
  const colorDialog = useRef<HTMLDialogElement>(null)
  const player = game.players.find((entry) => entry.id === playerId)
  const current = game.players[game.current]
  const winner = game.players.find((entry) => entry.id === game.winnerId)
  const synchronized = hand?.gameId === game.gameId && hand.version === game.version
  const top = game.topCard.kind === 'number' ? String(game.topCard.value) :
    ({ skip: 'Skip', reverse: 'Reverse', draw2: 'Draw two', wild: 'Wild', wild4: 'Wild draw four' }[game.topCard.kind])
  const drawn = hand?.cards.find((card) => card.id === hand.drawnCardId) ?? null
  const canAct = connected && !pending && !!player?.connected && current?.id === playerId

  const chooseOpening = (color: Color) => onAction({ type: 'choose-color', color })
  const playDrawn = (color?: Color) => {
    onAction(color ? { type: 'play-drawn', color } : { type: 'play-drawn' })
  }
  return <section className="phone-game">
    <YunoGuide />
    <p>Round {game.round} · Active color: <strong>{game.activeColor}</strong> · Score: <strong>{game.scores[playerId] ?? 0}</strong></p>
    <p>Top card: <strong>{game.topCard.color ?? 'Wild'} {top}</strong></p>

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

    {game.phase === 'finished' ? <p role="status">{winner ? `${winner.name} wins!` : 'The game ended without a winner.'}</p> :
      !player ? <p role="status">Watching · {current?.name ?? 'Player'}’s turn</p> :
        !synchronized ? <p role="status">Syncing your cards…</p> :
          game.phase === 'opening' && current?.id === playerId ? <section className="phone-decision">
            <h2>Choose the opening color</h2>
            <div className="hand-actions">{COLORS.map((color) =>
              <button type="button" className={`button card-${color}`} key={color} disabled={!canAct}
                onClick={() => chooseOpening(color)}>{colorNames[color]}</button>)}</div>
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
                <dialog ref={colorDialog} className="color-dialog">
                  <h2>Choose the next color</h2>
                  <div className="color-options">{COLORS.map((color) =>
                    <button type="button" key={color} className={`color-choice card-${color}`}
                      onClick={() => { playDrawn(color); colorDialog.current?.close() }}>{colorNames[color]}</button>)}</div>
                </dialog>
              </section> :
                game.phase === 'round-ended' ? <p role="status">Round complete. The host starts the next deal.</p> :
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
  </section>
}
