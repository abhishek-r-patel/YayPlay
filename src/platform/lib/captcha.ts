type TurnstileOptions = {
  sitekey: string
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': () => void
}

export type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileOptions) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window { turnstile?: TurnstileApi }
}

const TEST_PROJECT_REF = 'bvfowszswkvmiglwplrg'
const TEST_SITE_KEY = /^(?:1x|2x|3x)0{20}(?:AA|AB|BB|FF)$/
let loader: Promise<TurnstileApi> | null = null

export function turnstileSiteKey(): string {
  const key = import.meta.env.VITE_TURNSTILE_SITE_KEY
  if (!key || key.startsWith('your-')) throw new Error('Human verification is not configured.')
  if (TEST_SITE_KEY.test(key)) {
    let hostname: string
    try {
      hostname = new URL(import.meta.env.VITE_SUPABASE_URL).hostname
    } catch {
      throw new Error('Supabase is not configured for the disposable test project.')
    }
    validateTestSiteKey(import.meta.env.PROD, hostname === `${TEST_PROJECT_REF}.supabase.co`)
  }
  return key
}

export function validateTestSiteKey(isProduction: boolean, isDesignatedProject: boolean): void {
  if (isProduction || !isDesignatedProject) {
    throw new Error('Test verification keys are allowed only in local development against the designated test project.')
  }
}

export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (loader) return loader
  loader = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    const timer = window.setTimeout(() => fail(), 15000)
    const fail = () => {
      window.clearTimeout(timer)
      script.remove()
      reject(new Error('Human verification could not load. Check your connection and try again.'))
    }
    script.addEventListener('error', fail, { once: true })
    script.addEventListener('load', () => {
      window.clearTimeout(timer)
      if (!window.turnstile) {
        fail()
        return
      }
      resolve(window.turnstile)
    }, { once: true })
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    loader = null
    throw error
  })
  return loader
}
