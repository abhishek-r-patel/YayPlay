import { CardHandPad } from '../../platform/components/controllers/CardHandPad'
import type { PrivateHand } from '../../platform/types/room'
import type { GameAction, PublicGame } from './types'

type Props = {
  game: PublicGame
  hand: PrivateHand | null
  playerId: string
  connected: boolean
  pending: boolean
  onAction: (action: GameAction) => void
}

export default function PhoneView({ game, hand, playerId, connected, pending, onAction }: Props) {
  const player = game.players.find((entry) => entry.id === playerId)
  const current = game.players[game.current]
  const winner = game.players.find((entry) => entry.id === game.winnerId)
  const synchronized = hand?.gameId === game.gameId && hand.version === game.version
  const top = game.topCard.kind === 'number' ? String(game.topCard.value) :
    ({ skip: 'Skip', reverse: 'Reverse', draw2: 'Draw two', wild: 'Wild', wild4: 'Wild draw four' }[game.topCard.kind])
  return <section className="phone-game">
    <p>Active color: <strong>{game.activeColor}</strong></p>
    <p>Top card: <strong>{game.topCard.color ?? 'Wild'} {top}</strong></p>
    {game.phase === 'finished' ? <p role="status">{winner?.name ?? 'Player'} wins!</p> :
      !player ? <p role="status">Watching · {current?.name ?? 'Player'}’s turn</p> :
        !synchronized ? <p role="status">Syncing your cards…</p> :
          <CardHandPad
            cards={hand.cards}
            playableCardIds={hand.playableCardIds}
            isTurn={game.phase === 'turn' && current?.id === playerId}
            waitingFor={game.phase === 'call' ? game.players.find((entry) => entry.id === game.callPlayerId)?.name ?? null : current?.name ?? null}
            canCall={game.phase === 'call' && game.callPlayerId === playerId}
            callDeadline={game.callDeadline}
            connected={connected && player.connected}
            pending={pending}
            onPlay={(cardId, color) => onAction(color ? { type: 'play', cardId, color } : { type: 'play', cardId })}
            onDraw={() => onAction({ type: 'draw' })}
            onCall={() => onAction({ type: 'call' })}
          />}
  </section>
}
