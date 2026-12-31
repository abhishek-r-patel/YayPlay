import { expireTurn, isRecord, parseTurnMs } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export type DabEdgeOrientation = 'h' | 'v'

export type DabState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  players: GamePlayer[]
  size: 3 | 4 | 5
  turnMs: number | null
  /** Horizontal edges: key "r,c" for r in [0..size], c in [0..size-1] */
  hEdges: Record<string, string>
  /** Vertical edges: key "r,c" for r in [0..size-1], c in [0..size] */
  vEdges: Record<string, string>
  /** Box owners: key "r,c" for r,c in [0..size-1] */
  boxes: Record<string, string>
  scores: Record<string, number>
  current: number
  turnDeadline: number | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function edgeKey(r: number, c: number): string {
  return `${r},${c}`
}

function isBoxComplete(hEdges: Record<string, string>, vEdges: Record<string, string>, r: number, c: number): boolean {
  return (
    Boolean(hEdges[edgeKey(r, c)]) &&
    Boolean(hEdges[edgeKey(r + 1, c)]) &&
    Boolean(vEdges[edgeKey(r, c)]) &&
    Boolean(vEdges[edgeKey(r, c + 1)])
  )
}

function pickRandomOpenEdge(state: DabState): { o: DabEdgeOrientation; r: number; c: number } | null {
  const open: Array<{ o: DabEdgeOrientation; r: number; c: number }> = []
  for (let r = 0; r <= state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      if (!state.hEdges[edgeKey(r, c)]) open.push({ o: 'h', r, c })
    }
  }
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c <= state.size; c++) {
      if (!state.vEdges[edgeKey(r, c)]) open.push({ o: 'v', r, c })
    }
  }
  if (open.length === 0) return null
  const rand = new Uint32Array(1)
  crypto.getRandomValues(rand)
  return open[rand[0]! % open.length] ?? null
}

function finishDab(state: DabState, notice: string): DabState {
  const sorted = [...state.players].sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
  const top = state.scores[sorted[0]!.id] ?? 0
  const winners = sorted.filter((p) => (state.scores[p.id] ?? 0) === top)
  return {
    ...state,
    phase: 'finished',
    winnerId: winners.length === 1 ? winners[0]!.id : null,
    turnDeadline: null,
    notice,
  }
}

function applyEdge(
  state: DabState,
  actorId: string,
  o: DabEdgeOrientation,
  r: number,
  c: number,
  now: number,
  timedOut = false,
): DabState {
  const key = edgeKey(r, c)
  const hEdges = o === 'h' ? { ...state.hEdges, [key]: actorId } : state.hEdges
  const vEdges = o === 'v' ? { ...state.vEdges, [key]: actorId } : state.vEdges
  const boxes = { ...state.boxes }
  const scores = { ...state.scores }
  let gained = 0

  for (let br = 0; br < state.size; br++) {
    for (let bc = 0; bc < state.size; bc++) {
      const bk = edgeKey(br, bc)
      if (!boxes[bk] && isBoxComplete(hEdges, vEdges, br, bc)) {
        boxes[bk] = actorId
        gained++
      }
    }
  }

  if (gained > 0) {
    scores[actorId] = (scores[actorId] ?? 0) + gained
  }

  const totalBoxes = state.size * state.size
  const claimedCount = Object.keys(boxes).length
  const actorName = state.players.find((p) => p.id === actorId)?.name ?? 'Player'
  const prefix = timedOut ? `${actorName} timed out (random line). ` : ''

  const base: DabState = {
    ...state,
    version: state.version + 1,
    hEdges,
    vEdges,
    boxes,
    scores,
  }

  if (claimedCount >= totalBoxes) {
    const sorted = [...state.players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
    const top = scores[sorted[0]!.id] ?? 0
    const winners = sorted.filter((p) => (scores[p.id] ?? 0) === top)
    const winMsg = winners.length === 1 ? `${winners[0]!.name} wins with ${top} box${top === 1 ? '' : 'es'}!` : `Draw at ${top} boxes each!`
    return finishDab(base, `${prefix}${winMsg}`)
  }

  const nextIndex = gained > 0 ? state.current : (state.current + 1) % state.players.length
  const nextName = state.players[nextIndex]?.name ?? 'Next player'
  const notice = gained > 0
    ? `${prefix}${actorName} completed ${gained} box${gained === 1 ? '' : 'es'}! Go again.`
    : `${prefix}${nextName}'s turn.`

  return {
    ...base,
    current: nextIndex,
    turnDeadline: state.turnMs ? now + state.turnMs : null,
    notice,
  }
}

export const dotsAndBoxesModule: GameModule<DabState> = {
  id: 'dots-and-boxes',
  name: 'Dots and Boxes',
  minPlayers: 2,
  maxPlayers: 4,
  hasPrivateState: false,

  createState(gameId, players, settings: GameSettings, now): DabState {
    if (players.length < 2 || players.length > 4) throw new Error('Dots and Boxes requires 2 to 4 players.')
    const rawSize = Number(settings.gridSize)
    const size: 3 | 4 | 5 = rawSize === 3 || rawSize === 5 ? rawSize : 4
    const turnMs = parseTurnMs(settings)
    const scores = Object.fromEntries(players.map((p) => [p.id, 0]))
    return {
      gameId,
      version: 0,
      phase: 'playing',
      players: players.map((p) => ({ ...p })),
      size,
      turnMs,
      hEdges: {},
      vEdges: {},
      boxes: {},
      scores,
      current: 0,
      turnDeadline: turnMs ? now + turnMs : null,
      winnerId: null,
      walkover: false,
      notice: `${players[0]!.name} draws first on the ${size}×${size} grid.`,
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<DabState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    const active = state.players[state.current]
    if (!active || active.id !== actorId) return { state, status: 'rejected', reason: 'Not your turn.' }
    if (!isRecord(rawAction) || rawAction.type !== 'edge') return { state, status: 'rejected', reason: 'Invalid action.' }
    const o = rawAction.o
    const r = rawAction.r
    const c = rawAction.c
    if ((o !== 'h' && o !== 'v') || typeof r !== 'number' || typeof c !== 'number' || !Number.isInteger(r) || !Number.isInteger(c)) {
      return { state, status: 'rejected', reason: 'Invalid edge coordinates.' }
    }
    if (o === 'h') {
      if (r < 0 || r > state.size || c < 0 || c >= state.size) return { state, status: 'rejected', reason: 'Edge out of bounds.' }
      if (state.hEdges[edgeKey(r, c)]) return { state, status: 'rejected', reason: 'Edge already drawn.' }
    } else {
      if (r < 0 || r >= state.size || c < 0 || c > state.size) return { state, status: 'rejected', reason: 'Edge out of bounds.' }
      if (state.vEdges[edgeKey(r, c)]) return { state, status: 'rejected', reason: 'Edge already drawn.' }
    }
    return { state: applyEdge(state, actorId, o, r, c, now, false), status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    const active = state.players[state.current]
    const pick = pickRandomOpenEdge(state)
    if (!active || !pick) {
      return { state: finishDab({ ...state, version: state.version + 1 }, 'All edges completed.'), changed: true }
    }
    return { state: applyEdge(state, active.id, pick.o, pick.r, pick.c, now, true), changed: true }
  },

  skipAway: (state, playerId, now) => expireTurn(dotsAndBoxesModule.advanceClock, state, playerId, now),

  setConnection(state, playerId, connected) {
    return { ...state, version: state.version + 1, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const mapRecord = (rec: Record<string, string>) =>
      Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, v === previousId ? nextId : v]))
    const scores = { ...state.scores }
    if (previousId in scores) {
      scores[nextId] = scores[previousId] ?? 0
      delete scores[previousId]
    }
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      hEdges: mapRecord(state.hEdges),
      vEdges: mapRecord(state.vEdges),
      boxes: mapRecord(state.boxes),
      scores,
      winnerId: state.winnerId === previousId ? nextId : state.winnerId,
    }
  },

  getVersion: (s) => s.version,
  getGameId: (s) => s.gameId,
  getPhase: (s) => s.phase,
  getPlayers: (s) => s.players,
  getWinnerId: (s) => s.winnerId,
  isWalkover: (s) => s.walkover,
  getTurnDeadline: (s) => s.turnDeadline,

  getPlacements(state): GamePlacement[] {
    const sorted = [...state.players].sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    let rank = 1
    return sorted.map((p, idx) => {
      const score = state.scores[p.id] ?? 0
      const prevScore = idx > 0 ? (state.scores[sorted[idx - 1]!.id] ?? 0) : score
      if (idx > 0 && score < prevScore) rank = idx + 1
      return { playerId: p.id, placement: rank, disqualified: false, points: score }
    })
  },

  publicSnapshot(state): GenericPublicState {
    return {
      gameKey: 'dots-and-boxes',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.turnDeadline,
      data: {
        size: state.size,
        hEdges: state.hEdges,
        vEdges: state.vEdges,
        boxes: state.boxes,
        scores: state.scores,
        current: state.current,
        notice: state.notice,
      },
    }
  },

  privateSnapshot: (): GenericPrivateState | null => null,
  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: () => null,
}
