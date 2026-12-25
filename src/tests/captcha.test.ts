import { afterEach, describe, expect, it, vi } from 'vitest'
import { turnstileSiteKey, validateTestSiteKey } from '../platform/lib/captcha'

afterEach(() => vi.unstubAllEnvs())

describe('human verification configuration', () => {
  it('rejects a missing key', () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
    expect(() => turnstileSiteKey()).toThrow('not configured')
  })

  it('restricts provider test keys to local development against the approved test project', () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '1x00000000000000000000AA')
    expect(() => validateTestSiteKey(false, false)).toThrow('designated test project')
    expect(() => validateTestSiteKey(false, true)).not.toThrow()
    expect(() => validateTestSiteKey(true, true)).toThrow('local development')
  })
})
