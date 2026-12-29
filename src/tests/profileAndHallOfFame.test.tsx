import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LeaderboardPage } from '../platform/pages/LeaderboardPage'
import { LegalPage } from '../platform/pages/LegalPage'
import { PROFILE_AUTH_STORAGE_KEY } from '../platform/lib/profileAuth'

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
})
