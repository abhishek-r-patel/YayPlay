import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInAnonymously: vi.fn(),
  signOut: vi.fn(),
}))

const createClient = vi.hoisted(() => vi.fn())
vi.mock('@supabase/supabase-js', () => ({
  createClient,
}))

beforeEach(() => {
  vi.resetModules()
  createClient.mockReturnValue({ auth })
  vi.stubGlobal('sessionStorage', {
    clear: vi.fn(),
    getItem: vi.fn(() => null),
    key: vi.fn(() => null),
    length: 0,
    removeItem: vi.fn(),
    setItem: vi.fn(),
  } satisfies Storage)
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'synthetic-public-key')
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null })
  auth.signInAnonymously.mockResolvedValue({
    data: { user: { id: 'synthetic-user', is_anonymous: true } }, error: null,
  })
  auth.signOut.mockResolvedValue({ error: null })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Supabase beta identity', () => {
  it('uses anonymous sign-in without a CAPTCHA token behind beta access', async () => {
    vi.stubEnv('VITE_BETA_ACCESS_ENABLED', 'true')
    const { identity } = await import('../platform/lib/supabase')
    await expect(identity()).resolves.toBe('synthetic-user')
    expect(auth.signInAnonymously).toHaveBeenCalledWith(undefined)
  })

  it('still requires CAPTCHA when beta access is not enabled', async () => {
    vi.stubEnv('VITE_BETA_ACCESS_ENABLED', 'false')
    const { identity } = await import('../platform/lib/supabase')
    await expect(identity()).rejects.toThrow('human verification')
    await expect(identity('test-token')).resolves.toBe('synthetic-user')
    expect(auth.signInAnonymously).toHaveBeenLastCalledWith({ options: { captchaToken: 'test-token' } })
  })

  it.each(['host', 'player', 'display'])('uses the %s role key when constructing the room client', async (role) => {
    vi.stubGlobal('window', { location: { pathname: role === 'player' ? '/join/ABC234' : `/${role}` } })
    const { getSupabase } = await import('../platform/lib/supabase')
    getSupabase()
    expect(createClient).toHaveBeenCalledWith(expect.any(String), expect.any(String), expect.objectContaining({
      auth: expect.objectContaining({ storageKey: `yayplay.auth.${role}`, persistSession: true }),
    }))
  })

  it('forgets only this browser role without revoking other sessions', async () => {
    const { forgetIdentity } = await import('../platform/lib/supabase')
    await forgetIdentity()
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    auth.signOut.mockResolvedValueOnce({ error: new Error('Could not sign out') })
    await expect(forgetIdentity()).rejects.toThrow('Could not sign out')
  })
})
