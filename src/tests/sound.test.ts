import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playSound, readSoundEnabled, saveSoundEnabled, triggerHaptic } from '../platform/lib/sound'

describe('sound helpers', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('defaults to enabled and persists mute choice', () => {
    expect(readSoundEnabled()).toBe(true)
    saveSoundEnabled(false)
    expect(readSoundEnabled()).toBe(false)
    saveSoundEnabled(true)
    expect(readSoundEnabled()).toBe(true)
  })

  it('safely no-ops when AudioContext or vibrate are unavailable', () => {
    expect(() => playSound('cardPlay', true)).not.toThrow()
    expect(() => playSound('winFanfare', false)).not.toThrow()
    expect(() => triggerHaptic([30, 20, 30], true)).not.toThrow()
  })
})
