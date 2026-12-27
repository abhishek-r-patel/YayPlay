const TEST_HOST = 'bvfowszswkvmiglwplrg.supabase.co'

export function integrationConfiguration(env: NodeJS.ProcessEnv) {
  const url = env.YAYPLAY_TEST_SUPABASE_URL ?? env.VITE_SUPABASE_URL
  const key = env.YAYPLAY_TEST_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY
  const captchaToken = env.YAYPLAY_TEST_TURNSTILE_TOKEN
  const betaAccess = env.YAYPLAY_TEST_BETA_ACCESS_ENABLED === 'true'
  if (!url || !key || (!betaAccess && !captchaToken) || env.YAYPLAY_DISPOSABLE_CONFIRMED !== TEST_HOST) {
    throw new Error('Disposable-project integration settings are missing; see TESTING_AND_DEPLOYMENT.md.')
  }
  if (!URL.canParse(url)) throw new Error('Integration tests require a valid disposable-project URL.')
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' || parsed.hostname !== TEST_HOST || parsed.port || parsed.username || parsed.password ||
      parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('Integration tests are restricted to the approved disposable project.')
  }
  return { url, key, captchaToken }
}
