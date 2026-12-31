import { expireTurn, isRecord, parseTurnMs } from '../adapter'
import type { DispatchOutcome, GameModule, GamePlacement, GamePlayer, GenericPrivateState, GenericPublicState } from '../adapter'
import type { GameSettings } from '../registry'

export const BATTLESHIP_GRID = 7
export const BATTLESHIP_PLACE_MS = 60_000
export const FLEET_PRESETS: Record<string, readonly number[]> = {
  fast: [3, 2, 2],
  classic: [4, 3, 2, 2],
  heavy: [4, 3, 3, 2, 2],
  asymmetric: [5, 3, 2, 1],
}

export type FleetGrid = {
  /** Cells containing ships, encoded as "r,c" */
  ships: string[]
  /** Cells hit by opponents, encoded as "r,c" */
  hits: string[]
  /** Cells missed by opponents, encoded as "r,c" */
  misses: string[]
}

export type BattleshipsState = {
  gameId: string
  version: number
  phase: 'playing' | 'finished'
  stage: 'placing' | 'battle'
  /** Players whose fleets are locked in. */
  ready: string[]
  players: GamePlayer[]
  fleetPreset: string
  shipSizes: number[]
  turnMs: number | null
  fleets: Record<string, FleetGrid>
  eliminated: string[]
  current: number
  turnDeadline: number | null
  winnerId: string | null
  walkover: boolean
  notice: string | null
}

function key(r: number, c: number): string {
  return `${r},${c}`
}

function randomInt(max: number): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0]! % max
}

export type ShipPlacement = { r: number; c: number; horizontal: boolean }

/** The squares a ship covers, or null if it would leave the grid. */
export function shipCells(length: number, { r, c, horizontal }: ShipPlacement): string[] | null {
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0) return null
  const endR = horizontal ? r : r + length - 1
  const endC = horizontal ? c + length - 1 : c
  if (endR >= BATTLESHIP_GRID || endC >= BATTLESHIP_GRID) return null
  return Array.from({ length }, (_, i) => key(horizontal ? r : r + i, horizontal ? c + i : c))
}

/** All fleet squares, or null when a ship is off the grid or two ships overlap. Placements follow the order of `sizes`. */
export function fleetCells(sizes: readonly number[], placements: readonly ShipPlacement[]): string[] | null {
  if (placements.length !== sizes.length) return null
  const occupied = new Set<string>()
  for (const [index, placement] of placements.entries()) {
    const cells = shipCells(sizes[index]!, placement)
    if (!cells || cells.some((cell) => occupied.has(cell))) return null
    cells.forEach((cell) => occupied.add(cell))
  }
  return [...occupied]
}

export function randomPlacements(sizes: readonly number[]): ShipPlacement[] {
  for (;;) {
    const placements = sizes.map(() => ({
      r: randomInt(BATTLESHIP_GRID), c: randomInt(BATTLESHIP_GRID), horizontal: randomInt(2) === 0,
    }))
    if (fleetCells(sizes, placements)) return placements
  }
}

function withFleet(state: BattleshipsState, playerId: string, ships: string[], now: number): BattleshipsState {
  const fleets = { ...state.fleets, [playerId]: { ships, hits: [], misses: [] } }
  const ready = [...state.ready, playerId]
  const next = { ...state, version: state.version + 1, fleets, ready }
  if (ready.length < state.players.length) return next
  return {
    ...next,
    stage: 'battle',
    turnDeadline: state.turnMs ? now + state.turnMs : null,
    notice: `${state.players[0]!.name} fires first on the ${BATTLESHIP_GRID}×${BATTLESHIP_GRID} ocean!`,
  }
}

function placeRemaining(state: BattleshipsState, now: number): BattleshipsState {
  return state.players
    .filter((player) => !state.ready.includes(player.id))
    .reduce((next, player) => withFleet(next, player.id, fleetCells(next.shipSizes, randomPlacements(next.shipSizes))!, now), state)
}

function parsePlacements(value: unknown): ShipPlacement[] | null {
  if (!Array.isArray(value)) return null
  const placements: ShipPlacement[] = []
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.r !== 'number' || typeof entry.c !== 'number' || typeof entry.horizontal !== 'boolean') return null
    placements.push({ r: entry.r, c: entry.c, horizontal: entry.horizontal })
  }
  return placements
}

function intactCount(fleet: FleetGrid | undefined): number {
  if (!fleet) return 0
  return fleet.ships.filter((c) => !fleet.hits.includes(c)).length
}

function nextAlive(state: Pick<BattleshipsState, 'players' | 'eliminated'>, from: number): number {
  const n = state.players.length
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n
    if (!state.eliminated.includes(state.players[idx]!.id)) return idx
  }
  return from
}

function resolveShot(state: BattleshipsState, actorId: string, targetId: string, r: number, c: number, now: number): BattleshipsState {
  const targetFleet = state.fleets[targetId]
  if (!targetFleet) return state
  const ck = key(r, c)
  const isHit = targetFleet.ships.includes(ck)
  const updatedFleet: FleetGrid = isHit
    ? { ...targetFleet, hits: [...targetFleet.hits, ck] }
    : { ...targetFleet, misses: [...targetFleet.misses, ck] }
  const fleets = { ...state.fleets, [targetId]: updatedFleet }
  const actorName = state.players.find((p) => p.id === actorId)?.name ?? 'Captain'
  const targetName = state.players.find((p) => p.id === targetId)?.name ?? 'Fleet'

  const sunkNow = intactCount(updatedFleet) === 0
  const eliminated = sunkNow && !state.eliminated.includes(targetId)
    ? [...state.eliminated, targetId]
    : state.eliminated
  const survivors = state.players.filter((p) => !eliminated.includes(p.id))

  if (survivors.length <= 1) {
    const winner = survivors[0] ?? null
    return {
      ...state,
      version: state.version + 1,
      phase: 'finished',
      fleets,
      eliminated,
      winnerId: winner ? winner.id : null,
      turnDeadline: null,
      notice: winner
        ? `${actorName} sank ${targetName}'s last ship! ${winner.name} wins the battle!`
        : 'All fleets sunk!',
    }
  }

  const nextIdx = isHit ? state.current : nextAlive({ players: state.players, eliminated }, state.current)
  const hitMsg = isHit
    ? sunkNow
      ? `HIT & SUNK! ${actorName} eliminated ${targetName}! Bonus shot!`
      : `HIT! ${actorName} struck ${targetName} at (${r + 1},${c + 1})! Bonus shot!`
    : `Miss at (${r + 1},${c + 1}). ${state.players[nextIdx]!.name}'s turn.`

  return {
    ...state,
    version: state.version + 1,
    fleets,
    eliminated,
    current: nextIdx,
    turnDeadline: state.turnMs ? now + state.turnMs : null,
    notice: hitMsg,
  }
}

export const battleshipsModule: GameModule<BattleshipsState> = {
  id: 'battleships',
  name: 'Battleships',
  minPlayers: 2,
  maxPlayers: 6,
  hasPrivateState: true,

  createState(gameId, players, settings: GameSettings, now): BattleshipsState {
    if (players.length < 2 || players.length > 6) throw new Error('Battleships requires 2 to 6 players.')
    const presetKey = typeof settings.fleetPreset === 'string' && settings.fleetPreset in FLEET_PRESETS
      ? settings.fleetPreset
      : 'classic'
    const shipSizes = [...(FLEET_PRESETS[presetKey] ?? FLEET_PRESETS.classic!)]
    const turnMs = parseTurnMs(settings)
    const fleets = Object.fromEntries(players.map((p) => [p.id, { ships: [], hits: [], misses: [] }]))
    return {
      gameId,
      version: 0,
      phase: 'playing',
      stage: 'placing',
      ready: [],
      players: players.map((p) => ({ ...p })),
      fleetPreset: presetKey,
      shipSizes,
      turnMs,
      fleets,
      eliminated: [],
      current: 0,
      turnDeadline: now + BATTLESHIP_PLACE_MS,
      winnerId: null,
      walkover: false,
      notice: 'Captains, place your ships!',
    }
  },

  dispatch(state, actorId, rawAction, now): DispatchOutcome<BattleshipsState> {
    if (state.phase !== 'playing') return { state, status: 'rejected', reason: 'Game finished.' }
    if (state.stage === 'placing') {
      if (!isRecord(rawAction) || rawAction.type !== 'place' || !state.players.some((p) => p.id === actorId)) {
        return { state, status: 'rejected', reason: 'Place your ships first.' }
      }
      if (state.ready.includes(actorId)) return { state, status: 'rejected', reason: 'Your fleet is already locked in.' }
      const placements = parsePlacements(rawAction.ships)
      const cells = placements && fleetCells(state.shipSizes, placements)
      if (!cells) return { state, status: 'rejected', reason: 'Ships must fit on the grid without overlapping.' }
      return { state: withFleet(state, actorId, cells, now), status: 'accepted', reason: null }
    }
    const active = state.players[state.current]
    if (!active || active.id !== actorId) return { state, status: 'rejected', reason: 'Not your turn.' }
    if (!isRecord(rawAction) || rawAction.type !== 'fire') return { state, status: 'rejected', reason: 'Invalid action.' }

    const targetId = typeof rawAction.targetId === 'string' ? rawAction.targetId : ''
    const r = rawAction.r
    const c = rawAction.c
    if (!targetId || targetId === actorId || state.eliminated.includes(targetId)) {
      return { state, status: 'rejected', reason: 'Pick an active opponent.' }
    }
    const fleet = state.fleets[targetId]
    if (!fleet) return { state, status: 'rejected', reason: 'Unknown target.' }
    if (typeof r !== 'number' || typeof c !== 'number' || !Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= BATTLESHIP_GRID || c < 0 || c >= BATTLESHIP_GRID) {
      return { state, status: 'rejected', reason: 'Coordinates out of range.' }
    }
    const ck = key(r, c)
    if (fleet.hits.includes(ck) || fleet.misses.includes(ck)) {
      return { state, status: 'rejected', reason: 'Already fired at that square.' }
    }
    return { state: resolveShot(state, actorId, targetId, r, c, now), status: 'accepted', reason: null }
  },

  advanceClock(state, now) {
    if (state.phase !== 'playing' || state.turnDeadline === null || now < state.turnDeadline) {
      return { state, changed: false }
    }
    if (state.stage === 'placing') return { state: placeRemaining(state, now), changed: true }
    const nextIdx = nextAlive(state, state.current)
    const active = state.players[state.current]
    return {
      state: {
        ...state,
        version: state.version + 1,
        current: nextIdx,
        turnDeadline: state.turnMs ? now + state.turnMs : null,
        notice: `${active?.name ?? 'Captain'} timed out. ${state.players[nextIdx]!.name}'s turn.`,
      },
      changed: true,
    }
  },

  skipAway(state, playerId, now) {
    if (state.phase !== 'playing') return null
    if (state.stage === 'battle') return expireTurn(battleshipsModule.advanceClock, state, playerId, now)
    if (state.ready.includes(playerId) || !state.players.some((p) => p.id === playerId)) return null
    return withFleet(state, playerId, fleetCells(state.shipSizes, randomPlacements(state.shipSizes))!, now)
  },

  setConnection(state, playerId, connected) {
    return { ...state, version: state.version + 1, players: state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)) }
  },

  rebindPlayer(state, previousId, nextId) {
    if (previousId === nextId) return state
    const fleets = { ...state.fleets }
    if (previousId in fleets) {
      fleets[nextId] = fleets[previousId]!
      delete fleets[previousId]
    }
    return {
      ...state,
      version: state.version + 1,
      players: state.players.map((p) => (p.id === previousId ? { ...p, id: nextId } : p)),
      fleets,
      eliminated: state.eliminated.map((id) => (id === previousId ? nextId : id)),
      ready: state.ready.map((id) => (id === previousId ? nextId : id)),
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
    const sorted = [...state.players].sort((a, b) => intactCount(state.fleets[b.id]) - intactCount(state.fleets[a.id]))
    let rank = 1
    return sorted.map((p, idx) => {
      const intact = intactCount(state.fleets[p.id])
      const prevIntact = idx > 0 ? intactCount(state.fleets[sorted[idx - 1]!.id]) : intact
      if (idx > 0 && intact < prevIntact) rank = idx + 1
      const isWinner = state.winnerId === p.id
      return {
        playerId: p.id,
        placement: rank,
        disqualified: false,
        points: isWinner ? 100 : intact * 10,
      }
    })
  },

  publicSnapshot(state): GenericPublicState {
    // Public view never exposes intact ship positions!
    const publicFleets = Object.fromEntries(
      Object.entries(state.fleets).map(([id, f]) => [
        id,
        {
          hits: f.hits,
          misses: f.misses,
          intact: intactCount(f),
          total: f.ships.length,
        },
      ]),
    )
    return {
      gameKey: 'battleships',
      gameId: state.gameId,
      version: state.version,
      phase: state.phase,
      players: state.players.map((p) => ({ ...p })),
      winnerId: state.winnerId,
      walkover: state.walkover,
      turnDeadline: state.turnDeadline,
      data: {
        gridSize: BATTLESHIP_GRID,
        fleetPreset: state.fleetPreset,
        publicFleets,
        eliminated: state.eliminated,
        stage: state.stage,
        ready: state.ready,
        shipSizes: state.shipSizes,
        current: state.current,
        notice: state.notice,
      },
    }
  },

  privateSnapshot(state, playerId): GenericPrivateState | null {
    const fleet = state.fleets[playerId]
    if (!fleet) return null
    return {
      gameKey: 'battleships',
      gameId: state.gameId,
      version: state.version,
      data: {
        ownShips: fleet.ships,
        ownHits: fleet.hits,
        ownMisses: fleet.misses,
      },
    }
  },

  parsePublicState: (raw) => raw as GenericPublicState,
  parsePrivateState: (raw) => (isRecord(raw) ? (raw as GenericPrivateState) : null),
}
