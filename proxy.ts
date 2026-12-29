const COOKIE_NAME = '__Host-yayplay_beta'
const COOKIE_LIFETIME_SECONDS = 7 * 24 * 60 * 60
const MAX_PASSWORD_LENGTH = 256

type CookieParts = { expiresAt: number; signature: string }

function accessRequired(): boolean {
  return process.env.YAYPLAY_BETA_ACCESS_REQUIRED === 'true'
}

function password(): string | null {
  const value = process.env.YAYPLAY_BETA_PASSWORD
  return value ? value : null
}

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function equal(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}

async function sign(secret: string, value: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)))
}

function parseCookies(header: string | null): Map<string, string> {
  const cookies = new Map<string, string>()
  for (const part of header?.split(';') ?? []) {
    const separator = part.indexOf('=')
    if (separator < 0) continue
    cookies.set(part.slice(0, separator).trim(), part.slice(separator + 1).trim())
  }
  return cookies
}

async function passwordMatches(candidate: string, secret: string): Promise<boolean> {
  const digest = toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(candidate)))
  const expected = toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)))
  return equal(digest, expected)
}

async function createCookie(secret: string, now = Date.now()): Promise<CookieParts & { value: string }> {
  const expiresAt = Math.floor(now / 1000) + COOKIE_LIFETIME_SECONDS
  const unsigned = String(expiresAt)
  const signature = await sign(secret, unsigned)
  return { expiresAt, signature, value: `${unsigned}.${signature}` }
}

async function hasValidCookie(request: Request, secret: string, now = Date.now()): Promise<boolean> {
  const value = parseCookies(request.headers.get('cookie')).get(COOKIE_NAME)
  if (!value) return false
  const separator = value.indexOf('.')
  if (separator <= 0 || separator === value.length - 1) return false
  const unsigned = value.slice(0, separator)
  const expiresAt = Number(unsigned)
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(now / 1000)) return false
  const expected = await sign(secret, unsigned)
  return equal(value.slice(separator + 1), expected)
}

function escapeHtmlAttribute(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function originMatchesRequest(origin: string, request: Request, url: URL): boolean {
  let candidate: URL
  try {
    candidate = new URL(origin)
  } catch {
    return false
  }
  const hosts = [
    url.host,
    request.headers.get('host'),
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim(),
  ].filter((value): value is string => Boolean(value))
  const protocol = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || url.protocol.slice(0, -1)
  return candidate.protocol.slice(0, -1) === protocol && hosts.includes(candidate.host)
}

function loginPage(request: Request, message = ''): Response {
  const reason = message
    ? `<p class="error" role="alert">${message}</p>`
    : ''
  const url = new URL(request.url)
  const action = escapeHtmlAttribute(`${url.pathname}${url.search}`)
  return new Response(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'">
  <title>YayPlay beta access</title>
  <style>
    *{box-sizing:border-box}body{min-height:100vh;margin:0;display:grid;place-items:center;padding:1rem;background:#13161B;color:#F5F2EB;font:16px/1.5 system-ui,sans-serif}
    main{width:min(100%,28rem);border:1px solid #323946;border-radius:1.15rem;background:#1B1F27;padding:clamp(1.5rem,5vw,2.75rem);box-shadow:0 18px 48px #0008,inset 0 1px 0 #ffffff0d}
    .head{display:flex;align-items:center;gap:.6rem;margin-bottom:.35rem}h1{margin:0 0 .5rem;font-size:1.9rem;line-height:1.12}p{color:#B4B0A6;margin:.35rem 0 1.25rem}label{display:grid;gap:.45rem;font-weight:700}
    input,button{min-height:48px;border-radius:.75rem;font:inherit}input{border:1px solid #4A5364;background:#13161B;color:#F5F2EB;padding:.75rem 1rem}
    button{width:100%;margin-top:1rem;border:1px solid #096C61;background:linear-gradient(180deg,#16C2AE 0%,#0FA695 100%);color:#041815;font-weight:900;cursor:pointer;box-shadow:0 4px 0 #096C61,inset 0 1px 0 #ffffff55}
    button:active{transform:translateY(2px);box-shadow:0 2px 0 #096C61}
    .error{color:#FFABA8;margin:.5rem 0 1rem;font-weight:700}.badge{display:inline-flex;align-items:center;padding:.18rem .5rem;border-radius:999px;background:#1C3533;color:#6FE3D5;font-size:.72rem;font-weight:800;letter-spacing:.06em}
    @media(prefers-color-scheme:light){
      body{background:#EFE9DC;color:#221E19}
      main{border-color:#D4C8B4;background:#FAF6EE;box-shadow:0 18px 44px #48361e1f,inset 0 1px 0 #fff}
      p{color:#5F584D}input{border-color:#B3A286;background:#FFFDF8;color:#221E19}
      button{border-color:#06574E;background:linear-gradient(180deg,#119988 0%,#0B7F71 100%);color:#fff;box-shadow:0 4px 0 #06574E,inset 0 1px 0 #ffffff40}
      button:active{box-shadow:0 2px 0 #06574E}
      .error{color:#992226}.badge{background:#D9EFEA;color:#075B51}
    }
  </style>
</head>
<body>
  <main>
    <div class="head"><span class="badge">Beta</span></div>
    <h1>Welcome to game night</h1>
    <p>Enter the shared beta password to continue.</p>
    ${reason}
    <form method="post" action="${action}">
      <label for="password">Beta password
        <input id="password" name="password" type="password" autocomplete="current-password" maxlength="${MAX_PASSWORD_LENGTH}" required autofocus>
      </label>
      <button type="submit">Enter beta</button>
    </form>
  </main>
</body>
</html>`, {
    status: 401,
    headers: {
      'cache-control': 'private, no-store',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      'content-type': 'text/html; charset=utf-8',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
    },
  })
}

function unavailable(): Response {
  return new Response('Beta access is temporarily unavailable.', {
    status: 503,
    headers: { 'cache-control': 'no-store' },
  })
}

export default async function proxy(request: Request): Promise<Response | undefined> {
  if (!accessRequired()) return
  const secret = password()
  if (!secret) return unavailable()
  if (await hasValidCookie(request, secret)) return

  if (request.method === 'POST') {
    const url = new URL(request.url)
    const origin = request.headers.get('origin')
    const browserSameOrigin = request.headers.get('sec-fetch-site') === 'same-origin'
    if (origin && !browserSameOrigin && !originMatchesRequest(origin, request, url)) {
      return new Response('Invalid request origin.', { status: 403 })
    }
    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
      return new Response('Expected a form submission.', { status: 415 })
    }
    let candidate = ''
    try {
      candidate = String((await request.formData()).get('password') ?? '')
    } catch {
      return loginPage(request, 'Enter the beta password and try again.')
    }
    if (!candidate || candidate.length > MAX_PASSWORD_LENGTH || !await passwordMatches(candidate, secret)) {
      return loginPage(request, 'That password was not accepted.')
    }
    const cookie = await createCookie(secret)
    return new Response(null, {
      status: 303,
      headers: {
        'cache-control': 'no-store',
        location: `${url.pathname}${url.search}`,
        'set-cookie': `${COOKIE_NAME}=${cookie.value}; Max-Age=${COOKIE_LIFETIME_SECONDS}; Path=/; HttpOnly; Secure; SameSite=Lax`,
      },
    })
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed.', { status: 405 })
  }
  return loginPage(request)
}

export const config = {
  matcher: ['/((?!assets/).*)'],
}
