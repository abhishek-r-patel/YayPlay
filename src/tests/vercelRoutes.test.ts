import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Rewrite = { source: string; destination: string }

const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
  proxy: { entrypoint: string }
  rewrites: Rewrite[]
}

function destination(path: string): string | undefined {
  return config.rewrites.find(({ source }) => {
    const namedPattern = /^\/:path\((.*)\)$/.exec(source)
    const pattern = namedPattern ? `/${namedPattern[1]}` : source.replace(':code', '[^/]+')
    return new RegExp(`^${pattern}/?$`).test(path)
  })?.destination
}

describe('Vercel rewrite patterns', () => {
  it('uses the beta access proxy entrypoint', () => {
    expect(config.proxy.entrypoint).toBe('proxy.ts')
  })

  it('serves the app for direct and unknown page routes', () => {
    for (const path of ['/host', '/join', '/display', '/join/ABC234', '/join/abc-234', '/join/a.b', '/unknown/page']) {
      expect(destination(path)).toBe('/index.html')
    }
  })

  it('does not rewrite missing static assets to the app', () => {
    for (const path of ['/assets/missing.js', '/assets/missing', '/missing.svg']) {
      expect(destination(path)).toBeUndefined()
    }
  })
})
