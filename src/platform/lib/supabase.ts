import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { deviceAuthStorage, roomRole } from './deviceStorage'

let client: SupabaseClient | null = null

export function isLegacyRoomFallback(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const message = error.message.toLowerCase()
  return message.includes('could not find the function') ||
    message.includes('another contract') ||
    message.includes('unavailable to a display')
}

export function betaAccessEnabled(): boolean {
  return import.meta.env.VITE_BETA_ACCESS_ENABLED === 'true'
}

export function getSupabase(): SupabaseClient {
  if (client) return client
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !key || url.startsWith('your-') || key.startsWith('your-')) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  }
  client = createClient(url, key, {
    auth: {
      storage: deviceAuthStorage(roomRole(), `sb-${new URL(url).hostname.split('.')[0]}-auth-token`),
      storageKey: `yayplay.auth.${roomRole()}`,
      persistSession: true, autoRefreshToken: true, detectSessionInUrl: false,
    },
    // Keeps the connection alive while the tab is hidden, where browsers slow ordinary timers.
    realtime: { worker: typeof Worker !== 'undefined' },
  })
  return client
}

export async function forgetIdentity(): Promise<void> {
  const { error } = await getSupabase().auth.signOut({ scope: 'local' })
  if (error) throw error
}

export async function existingIdentity(): Promise<string | null> {
  const supabase = getSupabase()
  const { data: session, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError
  if (!session.session) return null
  if (session.session.user.is_anonymous !== true) throw new Error('This app needs an anonymous session.')
  return session.session.user.id
}

export async function identity(captchaToken?: string): Promise<string> {
  const current = await existingIdentity()
  if (current) return current
  if (!betaAccessEnabled() && !captchaToken) throw new Error('Complete the human verification before joining.')
  const supabase = getSupabase()
  const { data, error } = await supabase.auth.signInAnonymously(
    captchaToken ? { options: { captchaToken } } : undefined,
  )
  if (error) throw error
  if (!data.user || data.user.is_anonymous !== true) throw new Error('Could not create an anonymous session.')
  return data.user.id
}
