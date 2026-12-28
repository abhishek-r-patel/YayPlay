import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BetaPill } from '../platform/components/BetaPill'

afterEach(() => vi.unstubAllEnvs())

describe('Beta pill', () => {
  it('appears only in beta-access builds', () => {
    vi.stubEnv('VITE_BETA_ACCESS_ENABLED', 'true')
    expect(renderToStaticMarkup(<BetaPill />)).toContain('aria-label="Beta build"')
    expect(renderToStaticMarkup(<BetaPill />)).toContain('BETA')

    vi.stubEnv('VITE_BETA_ACCESS_ENABLED', 'false')
    expect(renderToStaticMarkup(<BetaPill />)).toBe('')
  })
})
