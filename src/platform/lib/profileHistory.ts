import { getProfileSupabase, isSchemaUnavailableError } from './profileAuth'
import { DEFAULT_AVATAR_ID, isAvatarId } from './avatars'
import type { AvatarId } from './avatars'

export type PersonalHistoryEntry = {
  id: string
  gameId: string
  rank: number
  isWinner: boolean
  cardsRemaining: number | null
  score: number | null
  playedAt: string
}

export type PublicLeaderEntry = {
  id: string
  gameId: string
  alias: string
  color: string
  avatarId: AvatarId
  wins: number
  gamesPlayed: number
}

export type PublicRecentMatch = {
  id: string
  gameId: string
  alias: string
  color: string
  avatarId: AvatarId
  rank: number
  completedAt: string
}

export type HallOfFameSnapshot =
  | { status: 'empty' }
  | { status: 'unavailable'; message: string }
  | {
      status: 'ready'
      totalPublishedGames: number
      leaders: PublicLeaderEntry[]
      recent: PublicRecentMatch[]
    }

export async function fetchPersonalHistory(userId: string): Promise<{
  status: 'ready' | 'unavailable'
  entries: PersonalHistoryEntry[]
  message?: string
}> {
  try {
    const supabase = getProfileSupabase()
    const { data, error } = await supabase
      .from('yay_personal_results')
      .select('id, game_id, rank, is_winner, cards_remaining, score, played_at')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('played_at', { ascending: false })
      .limit(50)
    if (error) throw error
    const entries: PersonalHistoryEntry[] = (data ?? []).map((row) => ({
      id: String(row.id),
      gameId: String(row.game_id),
      rank: Number(row.rank),
      isWinner: Boolean(row.is_winner),
      cardsRemaining: row.cards_remaining === null ? null : Number(row.cards_remaining),
      score: row.score === null ? null : Number(row.score),
      playedAt: String(row.played_at),
    }))
    return { status: 'ready', entries }
  } catch (error) {
    if (isSchemaUnavailableError(error)) {
      return {
        status: 'unavailable',
        entries: [],
        message: 'Match history storage is not connected on this environment yet.',
      }
    }
    throw error
  }
}

export async function deletePersonalHistoryEntry(entryId: string, userId: string): Promise<void> {
  const supabase = getProfileSupabase()
  const { error } = await supabase.rpc('yay_delete_personal_result', { p_result_id: entryId })
  if (!error) return
  // Fallback if the RPC is unavailable in an older schema draft
  const { error: updateError } = await supabase
    .from('yay_personal_results')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', entryId)
    .eq('user_id', userId)
  if (updateError) throw updateError
}

export async function fetchHallOfFame(): Promise<HallOfFameSnapshot> {
  try {
    const supabase = getProfileSupabase()
    const { data, error } = await supabase
      .from('yay_public_results')
      .select('id, match_key, game_id, alias, color, avatar_id, rank, is_winner, completed_at')
      .order('completed_at', { ascending: false })
      .limit(100)
    if (error) throw error
    const rows = data ?? []
    if (rows.length === 0) return { status: 'empty' }

    const matches = new Set(rows.map((row) => String(row.match_key)))
    const leaderMap = new Map<string, PublicLeaderEntry>()
    for (const row of rows) {
      const avatarId = isAvatarId(row.avatar_id) ? row.avatar_id : DEFAULT_AVATAR_ID
      const color = String(row.color ?? '#18d9c4')
      const key = JSON.stringify([String(row.game_id), String(row.alias), color, avatarId])
      const existing = leaderMap.get(key)
      if (existing) {
        existing.gamesPlayed += 1
        if (row.is_winner) existing.wins += 1
      } else {
        leaderMap.set(key, {
          id: key,
          gameId: String(row.game_id),
          alias: String(row.alias),
          color,
          avatarId,
          wins: row.is_winner ? 1 : 0,
          gamesPlayed: 1,
        })
      }
    }

    const leaders = [...leaderMap.values()].sort(
      (a, b) => b.wins - a.wins || a.alias.localeCompare(b.alias),
    )
    const recent: PublicRecentMatch[] = rows.slice(0, 12).map((row) => ({
      id: String(row.id),
      gameId: String(row.game_id),
      alias: String(row.alias),
      color: String(row.color ?? '#18d9c4'),
      avatarId: isAvatarId(row.avatar_id) ? row.avatar_id : DEFAULT_AVATAR_ID,
      rank: Number(row.rank),
      completedAt: String(row.completed_at),
    }))

    return {
      status: 'ready',
      totalPublishedGames: matches.size,
      leaders,
      recent,
    }
  } catch (error) {
    if (isSchemaUnavailableError(error)) {
      return {
        status: 'unavailable',
        message: 'Saved results are not connected in this preview. Opted-in games will appear here.',
      }
    }
    throw error
  }
}
