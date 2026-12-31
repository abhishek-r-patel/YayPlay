import { createClient } from '@supabase/supabase-js'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_AVATAR_ID, isAvatarId } from './avatars'
import type { AvatarId } from './avatars'

export const PROFILE_AUTH_STORAGE_KEY = 'yayplay.profile.auth'

export type PlayerProfile = {
  userId: string
  alias: string
  color: string
  avatarId: AvatarId
  leaderboardOptIn: boolean
}

let profileClient: SupabaseClient | null = null

export function isSchemaUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error ?? '').toLowerCase()
  return (
    message.includes('does not exist') ||
    message.includes('could not find the table') ||
    message.includes('schema cache') ||
    message.includes('not configured')
  )
}

export function getProfileSupabase(): SupabaseClient {
  if (profileClient) return profileClient
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !key || url.startsWith('your-') || key.startsWith('your-')) {
    throw new Error('Supabase is not configured. Optional profiles are unavailable.')
  }
  // Isolated storage key & localStorage so profile auth NEVER overwrites
  // an active anonymous room seat or host tab in sessionStorage.
  profileClient = createClient(url, key, {
    auth: {
      storage: localStorage,
      storageKey: PROFILE_AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
  return profileClient
}

export async function getProfileSession(): Promise<Session | null> {
  const supabase = getProfileSupabase()
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!data.session || data.session.user.is_anonymous === true) return null
  return data.session
}

export async function signInProfileWithGoogle(): Promise<void> {
  const supabase = getProfileSupabase()
  const redirectTo = `${window.location.origin}/profile`
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  })
  if (error) throw error
}

export async function requestProfileEmailCode(email: string): Promise<void> {
  const normalized = email.trim()
  if (!normalized || !normalized.includes('@')) throw new Error('Enter a valid email address.')
  const supabase = getProfileSupabase()
  const { error } = await supabase.auth.signInWithOtp({
    email: normalized,
    options: { shouldCreateUser: true },
  })
  if (error) throw error
}

export async function verifyProfileEmailCode(email: string, code: string): Promise<Session> {
  const token = code.replace(/\s+/g, '')
  if (!/^\d{6,8}$/.test(token)) throw new Error('Enter the numeric verification code from your email.')
  const supabase = getProfileSupabase()
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token,
    type: 'email',
  })
  if (error) throw error
  if (!data.session) throw new Error('Verification did not return a session. Request a new code.')
  return data.session
}

export async function signOutProfile(): Promise<void> {
  const supabase = getProfileSupabase()
  // Stop saving results from linked rooms first. Only a database without v14 may be skipped.
  const unlink = await supabase.rpc('yay_unlink_all_rooms_v14')
  if (unlink.error && unlink.error.code !== 'PGRST202') {
    throw new Error('Could not stop saving results from your rooms, so you are still signed in. Try again.')
  }
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) throw error
}

export async function fetchOwnProfile(userId: string): Promise<PlayerProfile | null> {
  const supabase = getProfileSupabase()
  const { data, error } = await supabase
    .from('yay_profiles')
    .select('user_id, alias, color, avatar_id, leaderboard_opt_in')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  return {
    userId: String(data.user_id),
    alias: String(data.alias),
    color: String(data.color ?? '#18d9c4'),
    avatarId: isAvatarId(data.avatar_id) ? data.avatar_id : DEFAULT_AVATAR_ID,
    leaderboardOptIn: Boolean(data.leaderboard_opt_in),
  }
}

export async function saveOwnProfile(profile: PlayerProfile): Promise<PlayerProfile> {
  const alias = profile.alias.trim()
  if (!alias || [...alias].length > 24) throw new Error('Choose a display alias between 1 and 24 characters.')
  const supabase = getProfileSupabase()
  const { error } = await supabase.from('yay_profiles').upsert({
    user_id: profile.userId,
    alias,
    color: profile.color,
    avatar_id: profile.avatarId,
    leaderboard_opt_in: profile.leaderboardOptIn,
    updated_at: new Date().toISOString(),
  })
  if (error) throw error
  return { ...profile, alias }
}

export async function deleteOwnProfileData(): Promise<void> {
  const supabase = getProfileSupabase()
  const { error } = await supabase.rpc('yay_delete_own_profile')
  if (error) throw error
}
