import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Moon, Sun } from 'lucide-react'
import {
  applyTheme,
  readThemePreference,
  saveThemePreference,
  systemTheme,
  type Theme,
  type ThemePreference,
} from '../lib/theme'

type ThemeState = {
  theme: Theme
  preference: ThemePreference
  error: string | null
  choose: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeState | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readThemePreference)
  const [preference, setPreference] = useState(initial.preference)
  const [theme, setTheme] = useState(() => initial.preference ?? systemTheme())
  const [error, setError] = useState(initial.error)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    if (preference) return
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const update = () => setTheme(systemTheme(media))
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [preference])

  const choose = (next: Theme) => {
    setPreference(next)
    setTheme(next)
    applyTheme(next)
    setError(saveThemePreference(next))
  }

  return <ThemeContext.Provider value={{ theme, preference, error, choose }}>
    {children}
    {error && <p className="theme-warning" role="status">{error}</p>}
  </ThemeContext.Provider>
}

export function ThemeControl() {
  const state = useContext(ThemeContext)
  if (!state) return null
  return <div className="theme-control" role="group" aria-label="Appearance">
    <button type="button" className={state.theme === 'light' ? 'theme-active' : ''}
      aria-label="Use light mode" aria-pressed={state.theme === 'light'} onClick={() => state.choose('light')}>
      <Sun aria-hidden="true" /><span className="visually-hidden">Light</span>
    </button>
    <button type="button" className={state.theme === 'dark' ? 'theme-active' : ''}
      aria-label="Use dark mode" aria-pressed={state.theme === 'dark'} onClick={() => state.choose('dark')}>
      <Moon aria-hidden="true" /><span className="visually-hidden">Dark</span>
    </button>
  </div>
}
