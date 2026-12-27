import { defineConfig } from '@playwright/test'

const hosted = process.env.YAYPLAY_HOSTED_E2E === '1'
const testHost = 'bvfowszswkvmiglwplrg.supabase.co'
const testUrl = process.env.YAYPLAY_TEST_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const testKey = process.env.YAYPLAY_TEST_SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY
const testSiteKey = process.env.YAYPLAY_TEST_TURNSTILE_SITE_KEY ?? process.env.VITE_TURNSTILE_SITE_KEY
const betaAccess = process.env.YAYPLAY_TEST_BETA_ACCESS_ENABLED === 'true'
if (hosted && (process.env.YAYPLAY_DISPOSABLE_CONFIRMED !== testHost ||
    testUrl !== `https://${testHost}` ||
    !testKey ||
    (!betaAccess && !/^1x0{20}AA$/.test(testSiteKey ?? '')))) {
  throw new Error('Hosted browser tests require the approved disposable project and its test settings.')
}

export default defineConfig({
  testDir: './tests',
  testMatch: hosted ? '**/*.hosted.spec.ts' : '**/*.e2e.spec.ts',
  use: { baseURL: 'http://127.0.0.1:4178' },
  webServer: {
    command: `vite --mode ${hosted ? 'testdb' : 'development'} --host 127.0.0.1 --port 4178 --strictPort`,
    url: 'http://127.0.0.1:4178',
    reuseExistingServer: false,
    env: hosted ? {
      VITE_SUPABASE_URL: testUrl!,
      VITE_SUPABASE_ANON_KEY: testKey!,
      VITE_TURNSTILE_SITE_KEY: testSiteKey ?? '',
      VITE_BETA_ACCESS_ENABLED: betaAccess ? 'true' : 'false',
    } : {
      VITE_SUPABASE_URL: 'your-supabase-project-url',
      VITE_SUPABASE_ANON_KEY: 'your-supabase-publishable-or-anon-key',
      VITE_TURNSTILE_SITE_KEY: 'your-turnstile-site-key',
      VITE_BETA_ACCESS_ENABLED: 'false',
    },
  },
})
