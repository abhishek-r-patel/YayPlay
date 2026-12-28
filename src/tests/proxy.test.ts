import { afterEach, describe, expect, it, vi } from 'vitest'
import proxy, { config } from '../../proxy'

const password = 'synthetic-beta-password'
const url = 'https://beta-yayplay.vercel.app/host'

function request(method = 'GET', headers: HeadersInit = {}, body?: BodyInit): Request {
  return new Request(url, { method, headers, body })
}

async function loginCookie(): Promise<string> {
  vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'true')
  vi.stubEnv('YAYPLAY_BETA_PASSWORD', password)
  const response = await proxy(request('POST', {
    origin: 'https://beta-yayplay.vercel.app',
    'content-type': 'application/x-www-form-urlencoded',
  }, new URLSearchParams({ password }).toString()))
  return response!.headers.get('set-cookie')!.split(';', 1)[0]!
}

afterEach(() => vi.unstubAllEnvs())

describe('beta access middleware', () => {
  it('does not intercept projects that do not require beta access', async () => {
    vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'false')
    await expect(proxy(request())).resolves.toBeUndefined()
  })

  it('fails closed when beta access is required without a password', async () => {
    vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'true')
    vi.stubEnv('YAYPLAY_BETA_PASSWORD', '')
    const response = await proxy(request())
    expect(response?.status).toBe(503)
  })

  it('requires a password before the app request can continue', async () => {
    vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'true')
    vi.stubEnv('YAYPLAY_BETA_PASSWORD', password)
    const response = await proxy(request())
    expect(response?.status).toBe(401)
    const html = await response!.text()
    expect(html).toContain('shared beta password')
    expect(html).toContain('prefers-color-scheme:light')
    expect(response!.headers.get('cache-control')).toBe('private, no-store')
  })

  it('escapes the current URL in the password form action', async () => {
    vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'true')
    vi.stubEnv('YAYPLAY_BETA_PASSWORD', password)
    const response = await proxy(new Request(`${url}?next=%26quot%3B%20onfocus%3Dalert(1)`))
    const html = await response!.text()
    expect(html).not.toContain('action="/host?next=&quot; onfocus=alert')
    expect(html).toContain('action="/host?next=%26quot%3B%20onfocus%3Dalert(1)"')
  })

  it('rejects wrong passwords and cross-origin form submissions', async () => {
    vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'true')
    vi.stubEnv('YAYPLAY_BETA_PASSWORD', password)
    const wrong = await proxy(request('POST', {
      origin: 'https://beta-yayplay.vercel.app',
      'content-type': 'application/x-www-form-urlencoded',
    }, new URLSearchParams({ password: 'wrong' }).toString()))
    expect(wrong?.status).toBe(401)
    const foreign = await proxy(request('POST', {
      origin: 'https://example.com',
      'content-type': 'application/x-www-form-urlencoded',
    }, new URLSearchParams({ password }).toString()))
    expect(foreign?.status).toBe(403)
  })

  it('sets a signed HttpOnly cookie and allows later requests', async () => {
    const cookie = await loginCookie()
    expect(cookie).toMatch(/^__Host-yayplay_beta=\d+\.[a-f0-9]{64}$/)
    const response = await proxy(request('GET', { cookie }))
    expect(response).toBeUndefined()
  })

  it('accepts Vercel forwarded production aliases on form submission', async () => {
    vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'true')
    vi.stubEnv('YAYPLAY_BETA_PASSWORD', password)
    const response = await proxy(new Request('https://beta-yayplay-internal.vercel.app/host', {
      method: 'POST',
      headers: {
        origin: 'https://beta-yayplay.vercel.app',
        host: 'beta-yayplay.vercel.app',
        'x-forwarded-host': 'beta-yayplay.vercel.app',
        'x-forwarded-proto': 'https',
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ password }).toString(),
    }))
    expect(response?.status).toBe(303)
  })

  it('accepts a browser-confirmed same-origin password submission', async () => {
    vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'true')
    vi.stubEnv('YAYPLAY_BETA_PASSWORD', password)
    const response = await proxy(new Request('https://beta-yayplay-internal.vercel.app/host', {
      method: 'POST',
      headers: {
        origin: 'https://beta-yayplay.vercel.app',
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ password }).toString(),
    }))
    expect(response?.status).toBe(303)
  })

  it('rejects a forged cookie and protects non-asset routes', async () => {
    vi.stubEnv('YAYPLAY_BETA_ACCESS_REQUIRED', 'true')
    vi.stubEnv('YAYPLAY_BETA_PASSWORD', password)
    const response = await proxy(request('GET', { cookie: '__Host-yayplay_beta=9999999999.forged' }))
    expect(response?.status).toBe(401)
    expect(config.matcher).toContain('/((?!assets/).*)')
  })
})
