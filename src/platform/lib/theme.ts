export type Theme = 'light' | 'dark'
export type ThemePreference = Theme | null

export const THEME_STORAGE_KEY = 'yayplay.theme'

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

export function readThemePreference(storage?: Pick<Storage, 'getItem' | 'removeItem'>): {
  preference: ThemePreference
  error: string | null
} {
  try {
    const target = storage ?? localStorage
    const value = target.getItem(THEME_STORAGE_KEY)
    if (value === null) return { preference: null, error: null }
    if (isTheme(value)) return { preference: value, error: null }
    target.removeItem(THEME_STORAGE_KEY)
    return { preference: null, error: null }
  } catch {
    return { preference: null, error: 'Your theme choice could not be read. Device appearance is being used.' }
  }
}

export function systemTheme(media: Pick<MediaQueryList, 'matches'> = window.matchMedia('(prefers-color-scheme: light)')): Theme {
  return media.matches ? 'light' : 'dark'
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute(
    'content',
    theme === 'light' ? '#f5f7fb' : '#08090b',
  )
}

export function saveThemePreference(theme: Theme, storage?: Pick<Storage, 'setItem'>): string | null {
  try {
    (storage ?? localStorage).setItem(THEME_STORAGE_KEY, theme)
    return null
  } catch {
    return 'Your theme changed for this visit, but the choice could not be saved on this browser.'
  }
}
