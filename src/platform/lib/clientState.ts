import type { PublicGame } from '../../games/yuno/types'
import type { GenericPrivateState, GenericPublicState } from '../../games/adapter'
import type { Member, PrivateHand, RoomStanding } from '../types/room'
import type { LobbySnapshot } from './snapshots'

export type ClientState = {
  revision: number
  gameId: string | null
  members: Member[]
  game: PublicGame | null
  hand: PrivateHand | null
  genericGame?: GenericPublicState | null
  genericPrivate?: GenericPrivateState | null
  standings: RoomStanding[]
  standingsRevision: number
}

export function initialClientState(): ClientState {
  return {
    revision: -1, gameId: null, members: [], game: null, hand: null,
    genericGame: null, genericPrivate: null, standings: [], standingsRevision: -1,
  }
}

export function applyStandings(state: ClientState, revision: number, standings: RoomStanding[]): ClientState {
  if (revision <= state.standingsRevision) return state
  return { ...state, standingsRevision: revision, standings }
}

export function applyLobby(state: ClientState, lobby: LobbySnapshot): ClientState {
  if (lobby.revision <= state.revision) return state
  const changedGame = state.gameId !== lobby.gameId
  return {
    ...state, revision: lobby.revision, gameId: lobby.gameId, members: lobby.members,
    game: changedGame ? null : state.game, hand: changedGame ? null : state.hand,
    genericGame: changedGame ? null : (state.genericGame ?? null),
    genericPrivate: changedGame ? null : (state.genericPrivate ?? null),
  }
}

export function applyGame(state: ClientState, game: PublicGame): ClientState {
  if (game.gameId !== state.gameId || (state.game && game.version <= state.game.version)) return state
  return { ...state, game, genericGame: null }
}

export function applyGenericGame(state: ClientState, game: GenericPublicState): ClientState {
  if (game.gameId !== state.gameId || (state.genericGame && game.version <= state.genericGame.version)) return state
  return { ...state, game: null, genericGame: game }
}

export function applyHand(state: ClientState, hand: PrivateHand): ClientState {
  if (hand.gameId !== state.gameId || (state.hand && hand.version <= state.hand.version)) return state
  return { ...state, hand, genericPrivate: null }
}

export function applyGenericPrivate(state: ClientState, data: GenericPrivateState): ClientState {
  if (data.gameId !== state.gameId || (state.genericPrivate && data.version <= state.genericPrivate.version)) return state
  return { ...state, hand: null, genericPrivate: data }
}
