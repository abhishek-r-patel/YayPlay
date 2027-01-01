import type { GameModule, GenericPrivateState, GenericPublicState } from '../src/games/adapter'
import { gameAdapters } from '../src/games/adapters'
import { randomPlacements } from '../src/games/battleships/logic'
import { encodePoints } from '../src/games/doodle-dash/drawing'
import { packShapes } from '../src/games/shape-and-guess/shapes'
import { COLORS } from '../src/games/yuno/types'
import type { Card, PublicGame } from '../src/games/yuno/types'
import type { PrivateHand } from '../src/platform/types/room'

export type Seat = { id: string; name: string; color: string; avatarId: string; connected: boolean }
export type GameScreen = {
  label: string
  game: GenericPublicState
  /** What each seat may see; missing for games without secrets. */
  secrets: Record<string, GenericPrivateState | null>
}

// Names go up to the 24-character limit, because long names are what break a layout.
const NAMES = ['Alexandria Featherstone', 'Sam', 'Christopher-James Wilson', 'Priya', 'Maximiliana', 'Lee', 'Oluwaseun Adebayo', 'Jo']
const COLOURS = ['#b71c1c', '#0d47a1', '#1b5e20', '#e65100', '#4a148c', '#00695c', '#880e4f', '#37474f']

export const seats = (count: number): Seat[] => Array.from({ length: count }, (_, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i + 1}`,
  name: NAMES[i % NAMES.length]!,
  color: COLOURS[i % COLOURS.length]!,
  avatarId: '01-cat',
  connected: true,
}))

/** Runs work with repeatable dice and shuffles, so a layout failure can be reproduced. */
function seeded<T>(work: () => T): T {
  let seed = 7
  // mulberry32: a simpler generator repeated itself so evenly that no Ludo token ever left its yard.
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const random = Math.random
  const values = crypto.getRandomValues
  Math.random = next
  crypto.getRandomValues = ((array: Uint8Array | Uint32Array) => {
    const max = 2 ** (array.BYTES_PER_ELEMENT * 8)
    for (let i = 0; i < array.length; i++) array[i] = Math.floor(next() * max)
    return array
  }) as typeof crypto.getRandomValues
  try {
    return work()
  } finally {
    Math.random = random
    crypto.getRandomValues = values
  }
}

const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)]!

type Data = Record<string, any>

/** Moves a player might try. The rules reject any that do not fit the moment. */
function moves(game: GenericPublicState, secret: Data, id: string): unknown[] {
  const data = game.data as Data
  const other = pick(game.players.filter((player) => player.id !== id)).id
  const cell = (size: number) => Math.floor(Math.random() * size)
  switch (game.gameKey) {
    case 'noughts-and-crosses': return [{ type: 'claim', cell: cell(9) }]
    case 'four-in-a-row': return [{ type: 'drop', col: cell(7) }]
    case 'snakes-and-ladders': return [{ type: 'roll' }]
    case 'ludo-blitz': return [{ type: 'roll' }, { type: 'move', tokenIndex: 1 }, { type: 'move', tokenIndex: 0 }]
    case 'make-21': return [{ type: 'bet', amount: 50 }, pick([{ type: 'hit' }, { type: 'split' }, { type: 'stand' }]), { type: 'next-round' }]
    case 'colour-clash': return [{ type: 'answer', choice: cell(4) }, { type: 'next-round' }]
    case 'quiz-show': return [{ type: 'answer', choice: cell(4) }, { type: 'next-round' }]
    case 'simon-says': return [{ type: 'submit', taps: Array.from({ length: data.length }, () => cell(4)) }, { type: 'next-round' }]
    case 'word-rush': return [pick([{ type: 'add-word', word: `${data.prompt.letter}${'aeiou'[cell(5)]}ntastic${'abcdefgh'[cell(8)]}lly` }, { type: 'finish-round' }]), { type: 'next-round' }]
    case 'category-crunch': return [{ type: 'submit', answer: `${data.prompt.letter}ery unusual ${'abcdefgh'[cell(8)]}nswer` }, { type: 'next-round' }]
    case 'fib-finder': return [
      { type: 'submit-fib', text: `A believable but completely made-up fib ${cell(999)}` },
      { type: 'vote', choiceId: data.choices.length ? pick(data.choices as Data[]).id : '' },
      { type: 'next-round' },
    ]
    case 'bomb-pass': return [{ type: 'defuse-tap' }, { type: 'pass', targetId: other }]
    case 'hot-potato-meteor': return [{ type: 'fling', choice: cell(4), dir: 'left' }]
    case 'memory-match': return [{ type: 'flip', index: cell(data.pairCount * 2) }]
    case 'dots-and-boxes': return [{ type: 'edge', o: pick(['h', 'v']), r: cell(data.size + 1), c: cell(data.size + 1) }]
    case 'snap': return Math.random() < 0.2 ? [{ type: 'snap' }] : []
    case 'pass-the-poison': return [
      { type: 'set-cup', choice: pick(['pass', 'keep']), targetId: other },
      { type: 'respond', decision: pick(['accept', 'swap']) },
    ]
    case 'battleships': return [
      { type: 'place', ships: randomPlacements(data.shipSizes) },
      ...Array.from({ length: 12 }, () => ({ type: 'fire', targetId: other, r: cell(data.gridSize), c: cell(data.gridSize) })),
    ]
    case 'bluff-cheat': return [
      ...(Math.random() < 0.1 ? [{ type: 'bluff' }] : []),
      { type: 'play', cardIds: ((secret.hand ?? []) as Data[]).slice(0, 2).map((card) => card.id) },
    ]
    case 'sneak-peek': return [
      { type: 'peek-start' },
      ...(Math.random() < 0.05 ? [{ type: 'call' }] : []),
      { type: 'draw' }, pick([{ type: 'discard' }, { type: 'swap', slot: cell(4) }]), { type: 'skip' },
    ]
    case 'bomb-defuse': return [pick([
      { type: 'cut', wire: cell(5), bomb: data.bombIndex },
      { type: 'code', code: String(100 + cell(899)), bomb: data.bombIndex },
    ])]
    case 'mini-golf-showdown': return [{ type: 'shot', shot: data.shot, angle: cell(360), power: 30 + cell(60) }]
    case 'bumper-blobs': return [
      { type: 'aim', shot: data.shot, angle: cell(360), power: 40 + cell(60) },
      { type: 'nudge', shot: data.shot, targetId: null },
    ]
    case 'doodle-dash': return [
      { type: 'choose', turn: data.turn, index: 0 },
      { type: 'draw', turn: data.turn, ops: [{ op: 'line', id: cell(1e6), color: cell(6), width: cell(3), points: encodePoints([cell(250), cell(190), cell(250), cell(190)]) }] },
      { type: 'guess', turn: data.turn, text: pick(['a very long wrong guess', 'boat', 'house']) },
    ]
    case 'shape-and-guess': return [
      { type: 'choose', turn: data.turn, index: 0 },
      { type: 'build', turn: data.turn, scene: packShapes(Array.from({ length: 12 }, (_, i) => ({ kind: i % 7, x: i % 8, y: i % 3, z: (i * 3) % 8, size: i % 3, color: i % 8 }))) },
      { type: 'guess', turn: data.turn, text: pick(['a very long wrong guess', 'boat', 'house']) },
    ]
    case 'tambola': return [
      { type: 'claim', prize: pick(['early-five', 'four-corners', 'top-line', 'middle-line', 'bottom-line', 'full-house-1', 'full-house-2']), callCount: data.called.length },
    ]
    case 'city-maharaja': return [
      { type: data.stage === 'roll' ? 'roll' : data.stage === 'jam' ? 'miss' : data.stage === 'buy' ? 'buy' : data.stage === 'debt' ? 'liquidate' : data.stage === 'trade' ? 'decline' : 'end-turn', turn: data.turn, offerId: data.trade?.id },
    ]
    default: throw new Error(`No moves are listed for ${game.gameKey}.`)
  }
}

/** Plays a game through its own rules and keeps one screen for every stage it passes. */
export function playThrough(key: string, settings: Record<string, string | boolean> = {}, crowd = Infinity): GameScreen[] {
  return seeded(() => {
    const module = gameAdapters.get(key) as GameModule
    const players = seats(Math.max(module.minPlayers, Math.min(module.maxPlayers, crowd)))
    let now = Date.now()
    let state = module.createState('game-1', players as never, settings, now)
    const screens = new Map<string, GameScreen>()

    for (let step = 0; step < 8000; step++) {
      const game = structuredClone(module.publicSnapshot(state))
      // The host session adds these to every game it sends.
      if (game.turnDeadline !== null) game.remainingMs = Math.max(0, game.turnDeadline - now)
      if (game.phase === 'finished' && !module.teamWon) {
        const places = new Map(module.getPlacements(state).map((entry) => [entry.playerId, entry.placement]))
        game.places = game.players.map((player) => places.get(player.id) ?? 0)
      }
      const secrets = Object.fromEntries(players.map((player) => [
        player.id, structuredClone(module.privateSnapshot(state, player.id)),
      ]))
      const stage = game.phase === 'finished' ? 'finished' : `playing ${String(game.data.stage ?? '')}`.trim()
      // Later screens replace earlier ones: they have fuller boards, hands and scores.
      screens.set(stage, { label: stage, game, secrets })
      if (step === 0) screens.set('start', { label: 'start', game, secrets })
      if (game.phase === 'finished') break

      let moved = false
      for (const player of [...players].sort(() => Math.random() - 0.5)) {
        for (const move of moves(game, (secrets[player.id]?.data ?? {}) as Data, player.id)) {
          const result = module.dispatch(state, player.id, move, now)
          if (result.status !== 'accepted') continue
          state = result.state
          moved = true
          break
        }
        if (moved) break
      }
      if (!moved && module.hostAction) {
        const result = module.hostAction(state, { type: 'confirm' }, now)
        if (result.status === 'accepted') state = result.state
      }
      now += moved ? 250 : 1500
      state = module.advanceClock(state, now).state
    }
    return [...screens.values()]
  })
}

type YunoScreen = { label: string; game: PublicGame; hand: PrivateHand }

/** yUno keeps its own state shape, so its phases are written out here. */
export function yunoScreens(count: number, handSize: number): YunoScreen[] {
  const players = seats(count)
  const [me, next] = players as [Seat, Seat]
  const cards: Card[] = Array.from({ length: handSize }, (_, i) => i % 7 === 6
    ? { id: `card-${i}`, color: null, kind: 'wild4' }
    : { id: `card-${i}`, color: COLORS[i % 4]!, kind: 'number', value: i % 10 })
  const each = <T>(value: (index: number) => T) => Object.fromEntries(players.map((player, i) => [player.id, value(i)]))
  const screen = (label: string, change: Partial<PublicGame>, hand: Partial<PrivateHand> = {}): YunoScreen => ({
    label,
    game: {
      gameId: 'game-1', version: 1, round: 3, dealer: 0, matchFormat: 'classic-500', finishedOrder: [], phase: 'turn',
      current: 0, direction: 1, activeColor: 'blue', players, eligiblePlayerIds: players.map((player) => player.id),
      scores: each((i) => i * 40), dqPlayerIds: [], counts: each((i) => i + 2), topCard: { id: 'top', color: 'blue', kind: 'number', value: 7 },
      drawCount: 60, challengePlayerId: null, challengeDeadline: null, drawnCardPlayable: false, lastCardPlayerId: null,
      roundWinnerId: null, roundPoints: 0, winnerId: null, walkover: false,
      turnDurationMs: 30000, turnDeadline: Date.now() + 600000, disconnectDeadline: null, ...change,
    },
    hand: {
      gameId: 'game-1', version: 1, cards, playableCardIds: cards.slice(0, 3).map((card) => card.id),
      drawnCardId: null, challengeReveal: null, ...hand,
    },
  })
  return [
    screen('my turn', { lastCardPlayerId: next.id }),
    screen('waiting', { current: 1 }),
    screen('opening', { phase: 'opening' }),
    screen('draw choice', { phase: 'draw-choice', drawnCardPlayable: true }, { drawnCardId: 'card-0' }),
    screen('challenge', { phase: 'challenge', challengePlayerId: me.id, challengeDeadline: Date.now() + 600000 }),
    screen('round ended', { phase: 'round-ended', roundWinnerId: next.id, roundPoints: 120 }),
    screen('finished', { phase: 'finished', winnerId: me.id }),
  ]
}
