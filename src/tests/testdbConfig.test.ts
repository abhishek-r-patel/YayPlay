import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { validateTestProjectUrl } from '../../vite.config'
import { integrationConfiguration } from '../../tests/integrationConfig'

const host = 'bvfowszswkvmiglwplrg.supabase.co'
const testUrl = `https://${host}`

function listHostedTests(overrides: Record<string, string> = {}) {
  const env = {
    SystemRoot: process.env.SystemRoot,
    PATH: process.env.PATH,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    YAYPLAY_HOSTED_E2E: '1',
    YAYPLAY_DISPOSABLE_CONFIRMED: host,
    VITE_SUPABASE_URL: testUrl,
    VITE_SUPABASE_ANON_KEY: 'synthetic-public-key',
    VITE_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    ...overrides,
  }
  return spawnSync(process.execPath, [
    join(process.cwd(), 'node_modules', '@playwright', 'test', 'cli.js'),
    'test', '--list',
  ], { cwd: process.cwd(), env, encoding: 'utf8', timeout: 20000 })
}

describe('disposable test project settings', () => {
  it('allows only the approved project for the test-mode app', () => {
    expect(() => validateTestProjectUrl(testUrl)).not.toThrow()
    for (const value of [undefined, 'https://live.example', `${testUrl}/other`]) {
      expect(() => validateTestProjectUrl(value)).toThrow('approved disposable Supabase project')
    }
  })

  it('discovers hosted tests with public Vite settings and explicit confirmation', () => {
    const result = listHostedTests()
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('party.hosted.spec.ts')
  })

  it('discovers hosted tests in beta-access mode without a test CAPTCHA key', () => {
    const result = listHostedTests({
      YAYPLAY_TEST_BETA_ACCESS_ENABLED: 'true',
      VITE_TURNSTILE_SITE_KEY: '',
    })
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('party.hosted.spec.ts')
  })

  it('uses the public file settings for integration only with test confirmation', () => {
    const env = {
      VITE_SUPABASE_URL: testUrl,
      VITE_SUPABASE_ANON_KEY: 'synthetic-public-key',
      YAYPLAY_TEST_TURNSTILE_TOKEN: 'synthetic-test-token',
      YAYPLAY_DISPOSABLE_CONFIRMED: host,
    }
    expect(integrationConfiguration(env)).toEqual({
      url: testUrl, key: 'synthetic-public-key', captchaToken: 'synthetic-test-token',
    })
    expect(() => integrationConfiguration({ ...env, YAYPLAY_DISPOSABLE_CONFIRMED: '' })).toThrow()
    expect(() => integrationConfiguration({ ...env, YAYPLAY_TEST_TURNSTILE_TOKEN: '' })).toThrow()
    expect(() => integrationConfiguration({ ...env, VITE_SUPABASE_URL: 'https://live.example' })).toThrow()
    expect(() => integrationConfiguration({ ...env, YAYPLAY_TEST_SUPABASE_URL: 'https://live.example' })).toThrow()
  })

  it('allows integration beta-access mode without a CAPTCHA token', () => {
    const env = {
      VITE_SUPABASE_URL: testUrl,
      VITE_SUPABASE_ANON_KEY: 'synthetic-public-key',
      YAYPLAY_TEST_BETA_ACCESS_ENABLED: 'true',
      YAYPLAY_DISPOSABLE_CONFIRMED: host,
    }
    expect(integrationConfiguration(env)).toEqual({
      url: testUrl, key: 'synthetic-public-key', captchaToken: undefined,
    })
  })

  it('refuses live-project settings, missing confirmation and non-test CAPTCHA', () => {
    const cases: Record<string, string>[] = [
      { VITE_SUPABASE_URL: 'https://live.example' },
      { YAYPLAY_DISPOSABLE_CONFIRMED: '' },
      { VITE_TURNSTILE_SITE_KEY: 'not-a-test-key' },
      { YAYPLAY_TEST_SUPABASE_URL: 'https://live.example' },
    ]
    for (const overrides of cases) {
      const result = listHostedTests(overrides)
      expect(result.status).not.toBe(0)
      expect(result.stderr).toContain('approved disposable project')
    }
  }, 30000)
})
