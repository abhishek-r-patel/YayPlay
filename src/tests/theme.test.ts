import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, readThemePreference, saveThemePreference, systemTheme, THEME_STORAGE_KEY } from '../platform/lib/theme'

afterEach(() => vi.unstubAllGlobals())

describe('theme preferences', () => {
  it('uses the device appearance until a supported choice is saved', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    }
    expect(readThemePreference(storage).preference).toBeNull()
    expect(systemTheme({ matches: true } as MediaQueryList)).toBe('light')
    expect(saveThemePreference('dark', storage)).toBeNull()
    expect(readThemePreference(storage).preference).toBe('dark')
  })

  it('clears unsupported stored values', () => {
    const removed: string[] = []
    const storage = {
      getItem: () => 'sepia',
      removeItem: (key: string) => removed.push(key),
    }
    expect(readThemePreference(storage).preference).toBeNull()
    expect(removed).toEqual([THEME_STORAGE_KEY])
  })

  it('reports blocked storage explicitly', () => {
    const storage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
      removeItem: () => {},
    }
    expect(readThemePreference(storage).error).toContain('could not be read')
    expect(saveThemePreference('light', storage)).toContain('could not be saved')
  })

  it('falls back when the localStorage property itself throws', () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => { throw new Error('blocked storage access') },
    })
    try {
      expect(readThemePreference().error).toContain('could not be read')
      expect(saveThemePreference('dark')).toContain('could not be saved')
    } finally {
      if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
      else Reflect.deleteProperty(globalThis, 'localStorage')
    }
  })

  it('applies theme and browser chrome metadata together', () => {
    const root = { dataset: {} as DOMStringMap, style: { colorScheme: '' } }
    const meta = { content: '', setAttribute: (_name: string, value: string) => { meta.content = value } }
    vi.stubGlobal('document', {
      documentElement: root,
      querySelector: () => meta,
    })
    applyTheme('light')
    expect(root.dataset.theme).toBe('light')
    expect(root.style.colorScheme).toBe('light')
    expect(meta.content).toBe('#EFE9DC')
    applyTheme('dark')
    expect(meta.content).toBe('#13161B')
  })
})
