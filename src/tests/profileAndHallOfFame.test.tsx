import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LeaderboardPage } from '../platform/pages/LeaderboardPage'
import { LegalPage } from '../platform/pages/LegalPage'
import { PROFILE_AUTH_STORAGE_KEY, isSchemaUnavailableError } from '../platform/lib/profileAuth'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('P10-P14 profiles, Hall of Fame, and DPDP legal pages', () => {
  it('uses an isolated auth storage key separate from anonymous room sessions', () => {
    expect(PROFILE_AUTH_STORAGE_KEY).toBe('yayplay.profile.auth')
  })

  it('renders an honest empty Hall of Fame preview with zero seeded rows', () => {
    const markup = renderToStaticMarkup(<LeaderboardPage />)
    expect(markup).toContain('Hall of Fame')
    expect(markup).toContain('Saved results are coming soon. Opted-in games will appear here.')
    expect(markup).not.toContain('leaderboard-row')
    expect(markup).not.toContain('hof-list')
  })

  it('includes India DPDP notice, 18+ account rule, Grievance Officer, and Hindi toggle on /privacy', () => {
    const markup = renderToStaticMarkup(<LegalPage kind="privacy" />)
    expect(markup).toContain('India DPDP Act, 2023')
    expect(markup).toContain('18 and older')
    expect(markup).toContain('Data Protection Board of India (DPBI)')
    expect(markup).toContain('Abhishek Patel')
    expect(markup).toContain('हिन्दी')
  })

  it('recognizes schema-unavailable and unconfigured profile errors', () => {
    expect(isSchemaUnavailableError(new Error('relation "yay_profiles" does not exist'))).toBe(true)
    expect(isSchemaUnavailableError(new Error('Could not find the table public.yay_public_results'))).toBe(true)
    expect(isSchemaUnavailableError(new Error('Supabase is not configured.'))).toBe(true)
    expect(isSchemaUnavailableError(new Error('Network timeout'))).toBe(false)
  })

  it('returns unavailable Hall of Fame snapshot gracefully when Supabase is not configured', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    const { fetchHallOfFame, fetchPersonalHistory } = await import('../platform/lib/profileHistory')
    const hof = await fetchHallOfFame()
    expect(hof.status).toBe('unavailable')
    const history = await fetchPersonalHistory('00000000-0000-0000-0000-000000000001')
    expect(history.status).toBe('unavailable')
    expect(history.entries).toEqual([])
  })

  it('renders /terms notice with free hobby disclaimer and trademark note', () => {
    const markup = renderToStaticMarkup(<LegalPage kind="terms" />)
    expect(markup).toContain('Terms of Use')
    expect(markup).toContain('free hobby project')
    expect(markup).toContain('not affiliated with or endorsed by Mattel')
  })
})
