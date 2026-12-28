import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetGuestPreferences, readGuestPreferences, saveGuestPreferences } from '../platform/lib/guestPreferences'

beforeEach(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('guest preferences', () => {
  it('remembers and forgets details without storing a room seat', () => {
    expect(readGuestPreferences()).toEqual({ value: null, error: null })
    expect(saveGuestPreferences({ name: 'Alex', color: '#b71c1c', avatarId: '09-fox' })).toBeNull()
    expect(readGuestPreferences()).toEqual({
      value: { name: 'Alex', color: '#b71c1c', avatarId: '09-fox' }, error: null,
    })
    expect(localStorage.getItem('yayplay.guest-preferences')).not.toContain('playerId')
    expect(forgetGuestPreferences()).toBeNull()
    expect(readGuestPreferences().value).toBeNull()
  })

  it('fails explicitly when storage is unavailable', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
      removeItem: () => { throw new Error('blocked') },
    })
    expect(readGuestPreferences().error).toContain('unavailable')
    expect(saveGuestPreferences({ name: 'Alex', color: '#b71c1c', avatarId: '08-star' })).toContain('could not be remembered')
    expect(forgetGuestPreferences()).toContain('could not be cleared')
  })
})
