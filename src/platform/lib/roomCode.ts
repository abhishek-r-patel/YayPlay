export const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function normalizeCode(value: string): string {
  return value.toUpperCase().split('').filter((char) => ROOM_ALPHABET.includes(char)).slice(0, 6).join('')
}

export function parseRoomQr(value: string, origin: string):
  { code: string } | { error: 'invalid' | 'different-origin' } {
  let url: URL
  try {
    url = new URL(value.trim())
  } catch (error) {
    if (error instanceof TypeError) return { error: 'invalid' }
    throw error
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return { error: 'invalid' }
  if (url.origin !== origin) return { error: 'different-origin' }
  if (url.search || url.hash) return { error: 'invalid' }
  const match = /^\/join\/([a-z0-9]{6})\/?$/i.exec(url.pathname)
  const code = match?.[1]?.toUpperCase()
  if (!code || [...code].some((char) => !ROOM_ALPHABET.includes(char))) return { error: 'invalid' }
  return { code }
}

export function createRoomCode(): string {
  const limit = Math.floor(256 / ROOM_ALPHABET.length) * ROOM_ALPHABET.length
  let code = ''
  while (code.length < 6) {
    const bytes = crypto.getRandomValues(new Uint8Array(8))
    for (const byte of bytes) {
      if (byte < limit) code += ROOM_ALPHABET[byte % ROOM_ALPHABET.length]
      if (code.length === 6) break
    }
  }
  return code
}

export function formatCode(code: string): string {
  return `${code.slice(0, 3)} - ${code.slice(3)}`
}
