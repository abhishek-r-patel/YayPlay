import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInAnonymously: vi.fn(),
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth }),
}))

beforeEach(() => {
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
})
