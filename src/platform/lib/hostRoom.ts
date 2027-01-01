import { createRoomCode } from './roomCode'
import { getSupabase, isLegacyRoomFallback } from './supabase'
import type { MatchStart, Member, Role, RoomInfo, RoomStanding } from '../types/room'
import type { AvatarId } from './avatars'
import { DEFAULT_AVATAR_ID, isAvatarId } from './avatars'

type ReservationResponse = {
  data: unknown
  error: { code: string; message: string } | null
}

export async function setHostSeat(room: RoomInfo, wanted: boolean, name: string, color: string, avatarId: AvatarId): Promise<void> {
  if (!isAvatarId(avatarId)) throw new Error('Choose a valid avatar icon.')
  const { error } = await getSupabase().rpc(room.contractVersion === 4 ? 'yay_set_host_seat_v4' : 'yay_set_host_seat_v2', {
    p_room_id: room.id, p_wanted: wanted, p_name: name.trim(), p_color: color,
    ...(room.contractVersion === 4 ? { p_avatar_id: avatarId } : {}),
  })
  if (error) throw new Error(error.message)
}

export async function settleMatch(
  roomId: string,
  matchId: string,
  winnerParticipantId: string | null,
  placements: Array<{
    participantId: string
    placement: number | null
    disqualified: boolean
    points: number
  }>,
  fingerprint: string,
  walkover: boolean,
  matchFormat: 'classic-500' | 'quick-game' | 'full-podium' | 'standard' = 'classic-500',
  gameKey: string = 'yuno',
): Promise<void> {
  // v14 handles matches without a winner (draws and solo play); v9 requires one.
  const { error } = await getSupabase().rpc(winnerParticipantId === null ? 'yay_settle_match_v14' : 'yay_settle_match_v9', {
    p_room_id: roomId,
    p_match_id: matchId,
    p_game_key: gameKey,
    p_winner_participant_id: winnerParticipantId,
    p_placements: placements,
    p_fingerprint: fingerprint,
    p_walkover: walkover,
    p_match_format: matchFormat,
  })
  if (error) {
    if (winnerParticipantId === null && error.code === 'PGRST202') {
      throw new Error('Draws and solo games need the latest database update, which is not applied yet.')
    }
    throw new Error(error.message)
  }
}

export async function settleTeamMatch(
  roomId: string,
  matchId: string,
  gameKey: string,
  teamWon: boolean,
  placements: Parameters<typeof settleMatch>[3],
  fingerprint: string,
): Promise<void> {
  const { error } = await getSupabase().rpc('yay_settle_team_match_v17', {
    p_room_id: roomId,
    p_match_id: matchId,
    p_game_key: gameKey,
    p_team_won: teamWon,
    p_placements: placements,
    p_fingerprint: fingerprint,
  })
  if (error) {
    if (error.code === 'PGRST202') {
      throw new Error('Team games need the latest database update, which is not applied yet.')
    }
    throw new Error(error.message)
  }
}

export async function setMatchPublish(roomId: string, matchId: string, publish: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('yay_set_match_publish_v14', {
    p_room_id: roomId, p_match_id: matchId, p_publish: publish,
  })
  if (error) throw new Error(error.message)
}

export async function fetchRoomStandings(room: RoomInfo): Promise<RoomStanding[]> {
  const { data, error } = await getSupabase().rpc(
    room.contractVersion === 4 ? 'yay_room_standings_v4' : 'yay_room_standings_v2',
    { p_room_id: room.id },
  )
  if (error) throw new Error(error.message)
  if (!Array.isArray(data)) throw new Error('The server returned invalid room standings.')
  const seen = new Set<string>()
  return data.map((entry: unknown): RoomStanding => {
    if (typeof entry !== 'object' || entry === null || !('id' in entry) || !('name' in entry) ||
        !('color' in entry) || !('wins' in entry) || typeof entry.id !== 'string' || !UUID.test(entry.id) ||
        seen.has(entry.id) || typeof entry.name !== 'string' || entry.name.trim() !== entry.name ||
        [...entry.name].length < 1 || [...entry.name].length > 24 ||
        typeof entry.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(entry.color) ||
        ('avatarId' in entry && !isAvatarId(entry.avatarId)) ||
        typeof entry.wins !== 'number' || !Number.isSafeInteger(entry.wins) || entry.wins < 0) {
      throw new Error('The server returned invalid room standings.')
    }

    seen.add(entry.id)
    return {
      id: entry.id, name: entry.name, color: entry.color,
      avatarId: 'avatarId' in entry && isAvatarId(entry.avatarId) ? entry.avatarId : DEFAULT_AVATAR_ID,
      wins: entry.wins,
    }
  })
}

export async function disqualifyPlayer(roomId: string, playerId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_disqualify_player_v3', {
    p_room_id: roomId, p_player_id: playerId,
  })
  if (error) throw new Error(error.message)
}

export async function setRoomLock(roomId: string, locked: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('yay_set_room_lock_v5', {
    p_room_id: roomId, p_locked: locked,
  })
  if (error) throw new Error(error.message)
}

export async function kickMember(roomId: string, memberId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_kick_member_v5', {
    p_room_id: roomId, p_member_id: memberId,
  })
  if (error) throw new Error(error.message)
}

export async function approveDisplayPairing(roomId: string, pairCode: string): Promise<{ pairCode: string; displayUserId: string }> {
  const normalized = pairCode.trim().toUpperCase().replace(/[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g, '')
  if (normalized.length !== 6) throw new Error('Enter a valid 6-character TV pairing code.')
  const { data, error } = await getSupabase().rpc('yay_approve_display_pairing_v5', {
    p_room_id: roomId, p_pair_code: normalized,
  })
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null || !('paired' in data) || data.paired !== true ||
      !('pairCode' in data) || typeof data.pairCode !== 'string' ||
      !('displayUserId' in data) || typeof data.displayUserId !== 'string') {
    throw new Error('The server returned invalid TV pairing details.')
  }
  return { pairCode: data.pairCode, displayUserId: data.displayUserId }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function reserveRoomCode(
  reserve: (code: string) => Promise<ReservationResponse>,
  nextCode: () => string = createRoomCode,
  contractVersion: 1 | 2 | 4 = 1,
  hostName?: string,
): Promise<RoomInfo> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = nextCode()
    const { data, error } = await reserve(code)
    if (error?.code === '23505') continue
    if (error) throw new Error(error.message)
    if (typeof data !== 'object' || data === null || !('id' in data) || !('code' in data) ||
        typeof data.id !== 'string' || !UUID.test(data.id) || data.code !== code) {
      throw new Error('The server returned an invalid room.')
    }
    if (contractVersion >= 2 && (!('hostUserId' in data) || !('hostPlayerId' in data))) {
      throw new Error('The server returned an invalid host seat.')
    }
    const hostUserId = 'hostUserId' in data ? data.hostUserId : undefined
    const hostPlayerId = 'hostPlayerId' in data ? data.hostPlayerId : undefined
    if (hostUserId !== undefined && (typeof hostUserId !== 'string' || !UUID.test(hostUserId))) {
      throw new Error('The server returned an invalid host identity.')
    }
    if (contractVersion >= 2 && hostPlayerId !== null &&
        (hostPlayerId === undefined || typeof hostPlayerId !== 'string' || !UUID.test(hostPlayerId))) {
      throw new Error('The server returned an invalid host seat.')
    }
    if (contractVersion === 1 && hostPlayerId !== undefined && hostPlayerId !== null &&
        (typeof hostPlayerId !== 'string' || !UUID.test(hostPlayerId))) {
      throw new Error('The server returned an invalid host seat.')
    }
    if (contractVersion >= 2 && hostName !== undefined && hostPlayerId === null) {
      throw new Error('The server did not create the host seat.')
    }
    if (contractVersion >= 2 && hostName === undefined && hostPlayerId !== null) {
      throw new Error('The server unexpectedly created a host seat.')
    }
    if (contractVersion === 1) return { id: data.id, code }
    if (typeof hostUserId !== 'string') throw new Error('The server returned an invalid host identity.')
    return {
      id: data.id, code, contractVersion,
      hostUserId,
      ...(typeof hostPlayerId === 'string' ? { hostPlayerId } : {}),
    }
  }
  throw new Error('Could not reserve a room after ten attempts. Please try again.')
}

export async function createHostRoom(): Promise<RoomInfo> {
  const client = getSupabase()
  try {
    return await reserveRoomCode(async (code) => client.rpc('yay_create_room_v4', {
      p_code: code, p_host_play: false, p_name: null, p_color: null, p_avatar_id: DEFAULT_AVATAR_ID,
    }), createRoomCode, 4)
  } catch (error) {
    if (!isLegacyRoomFallback(error)) throw error
    return reserveRoomCode(async (code) => client.rpc('yay_create_room_v2', {
      p_code: code, p_host_play: false, p_name: null, p_color: null,
    }), createRoomCode, 2)
  }
}

export async function createPlayingHostRoom(name: string, color: string, avatarId: AvatarId): Promise<RoomInfo> {
  const trimmed = name.trim()
  if ([...trimmed].length < 1 || [...trimmed].length > 24 || !/^#[0-9a-f]{6}$/i.test(color) ||
      !isAvatarId(avatarId)) {
    throw new Error('Enter a valid host nickname and avatar color.')
  }
  const client = getSupabase()
  try {
    return await reserveRoomCode(async (code) => client.rpc('yay_create_room_v4', {
      p_code: code, p_host_play: true, p_name: trimmed, p_color: color, p_avatar_id: avatarId,
    }), createRoomCode, 4, trimmed)
  } catch (error) {
    if (!isLegacyRoomFallback(error)) throw error
    return reserveRoomCode(async (code) => client.rpc('yay_create_room_v2', {
      p_code: code, p_host_play: true, p_name: trimmed, p_color: color,
    }), createRoomCode, 2, trimmed)
  }
}

function isRole(value: unknown): value is Role {
  return value === 'player' || value === 'spectator'
}

export function parseMembers(value: unknown): Member[] {
  if (!Array.isArray(value) || value.length > 30) throw new Error('The server returned an invalid member list.')
  const seen = new Set<string>()
  return value.map((entry: unknown): Member => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry) ||
        !('id' in entry) || typeof entry.id !== 'string' || !UUID.test(entry.id) || seen.has(entry.id) ||
        !('name' in entry) || typeof entry.name !== 'string' || entry.name.trim() !== entry.name ||
        [...entry.name].length < 1 || [...entry.name].length > 24 ||
        !('color' in entry) || typeof entry.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(entry.color) ||
        ('avatarId' in entry && !isAvatarId(entry.avatarId)) ||
        !('role' in entry) || !isRole(entry.role) ||
        !('requestedRole' in entry) || !isRole(entry.requestedRole) ||
        !('connected' in entry) || typeof entry.connected !== 'boolean' ||
        ('displayOnly' in entry && typeof entry.displayOnly !== 'boolean') ||
        ('recoveredFrom' in entry && entry.recoveredFrom !== null &&
          (typeof entry.recoveredFrom !== 'string' || !UUID.test(entry.recoveredFrom))) ||
        ('recoveryLineage' in entry && (!Array.isArray(entry.recoveryLineage) ||
          entry.recoveryLineage.some((id: unknown) => typeof id !== 'string' || !UUID.test(id)))) ||
        ('disqualified' in entry && typeof entry.disqualified !== 'boolean')) {
      throw new Error('The server returned an invalid member list.')
    }
    seen.add(entry.id)
    return {
      id: entry.id, name: entry.name, color: entry.color,
      avatarId: 'avatarId' in entry && isAvatarId(entry.avatarId) ? entry.avatarId : DEFAULT_AVATAR_ID,
      role: entry.role, requestedRole: entry.requestedRole, connected: entry.connected,
      ...(('displayOnly' in entry && entry.displayOnly === true) ? { displayOnly: true } : {}),
      ...(('recoveredFrom' in entry && typeof entry.recoveredFrom === 'string')
        ? { recoveredFrom: entry.recoveredFrom } : {}),
      ...(('recoveryLineage' in entry && Array.isArray(entry.recoveryLineage))
        ? { recoveryLineage: entry.recoveryLineage } : {}),
      ...(('disqualified' in entry && entry.disqualified === true) ? { disqualified: true } : {}),
    }
  })
}

export async function fetchMembers(room: RoomInfo): Promise<Member[]> {
  const { data, error } = await getSupabase().rpc(
    room.contractVersion === 4 ? 'yay_members_v4' : 'yay_members_v2',
    { p_room_id: room.id },
  )
  if (error) throw new Error(error.message)
  return parseMembers(data)
}

export async function heartbeat(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_heartbeat_v2', { p_room_id: roomId })
  if (error) throw new Error(error.message)
}

export async function setPresence(roomId: string, playerId: string, connected: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('yay_set_presence_v2', {
    p_room_id: roomId, p_player_id: playerId, p_connected: connected,
  })
  if (error) throw new Error(error.message)
}

export async function startRoomGame(room: RoomInfo, gameName: string): Promise<MatchStart> {
  const { data, error } = await getSupabase().rpc(
    room.contractVersion === 4 ? 'yay_start_game_v4' : 'yay_start_game_v3',
    {
    p_room_id: room.id, p_game_id: gameName,
    },
  )
  if (error) throw new Error(error.message)
  if (typeof data !== 'object' || data === null || !('gameId' in data) ||
      typeof data.gameId !== 'string' || !UUID.test(data.gameId) ||
      !('roster' in data) || !Array.isArray(data.roster)) {
    throw new Error('The server returned an invalid game.')
  }
  const seenUsers = new Set<string>()
  const seenParticipants = new Set<string>()
  const roster = data.roster.map((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null || !('userId' in entry) || !('participantId' in entry) ||
        typeof entry.userId !== 'string' || !UUID.test(entry.userId) || seenUsers.has(entry.userId) ||
        typeof entry.participantId !== 'string' || !UUID.test(entry.participantId) || seenParticipants.has(entry.participantId)) {
      throw new Error('The server returned an invalid frozen roster.')
    }
    seenUsers.add(entry.userId)
    seenParticipants.add(entry.participantId)
    return { userId: entry.userId, participantId: entry.participantId }
  })
  return { gameId: data.gameId, roster }
}

export async function returnToLobby(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_return_lobby_v2', { p_room_id: roomId })
  if (error) throw new Error(error.message)
}

export async function closeRoom(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_close_room_v2', { p_room_id: roomId })
  if (error) throw new Error(error.message)
}
