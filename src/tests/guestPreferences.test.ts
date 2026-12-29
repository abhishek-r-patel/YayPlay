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

  it('clears corrupt JSON and invalid preference shapes instead of leaving them stuck', () => {
    localStorage.setItem('yayplay.guest-preferences', '{not valid json')
    expect(readGuestPreferences()).toEqual({
      value: null,
      error: 'Saved guest details were invalid and have been cleared.',
    })
    expect(localStorage.getItem('yayplay.guest-preferences')).toBeNull()

    localStorage.setItem('yayplay.guest-preferences', JSON.stringify({
      name: '  padded  ', color: '#ff8d9c', avatarId: '08-star',
    }))
    expect(readGuestPreferences().error).toContain('invalid and have been cleared')
    expect(localStorage.getItem('yayplay.guest-preferences')).toBeNull()

    localStorage.setItem('yayplay.guest-preferences', JSON.stringify({
      name: 'Alex', color: '#ff8d9c', avatarId: '99-unknown',
    }))
    expect(readGuestPreferences().error).toContain('invalid and have been cleared')
    expect(localStorage.getItem('yayplay.guest-preferences')).toBeNull()
  })

  it('accepts unicode nicknames up to 24 code points and rejects 25', () => {
    const emoji24 = '🎉'.repeat(24)
    expect(saveGuestPreferences({ name: emoji24, color: '#18d9c4', avatarId: '08-star' })).toBeNull()
    expect(readGuestPreferences()).toEqual({
      value: { name: emoji24, color: '#18d9c4', avatarId: '08-star' },
      error: null,
    })

    localStorage.setItem('yayplay.guest-preferences', JSON.stringify({
      name: '🎉'.repeat(25), color: '#18d9c4', avatarId: '08-star',
    }))
    expect(readGuestPreferences().error).toContain('invalid and have been cleared')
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
