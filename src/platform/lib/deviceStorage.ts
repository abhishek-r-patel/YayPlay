export const DEVICE_RETENTION_MS = 24 * 60 * 60 * 1000
export type RoomRole = 'host' | 'player' | 'display'

const memory = new Map<string, string>()

function storage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return globalThis[kind] ?? null
  } catch {
    console.warn(`YayPlay cannot use ${kind}; using temporary storage instead.`)
    return null
  }
}

function read(store: Storage | null, key: string): string | null {
  try {
    return store?.getItem(key) ?? null
  } catch {
    console.warn('YayPlay cannot read browser storage; using temporary storage instead.')
    return null
  }
}

function write(store: Storage | null, key: string, value: string | null): boolean {
  if (!store) return false
  try {
    if (value === null) store.removeItem(key)
    else store.setItem(key, value)
    return true
  } catch {
    console.warn('YayPlay cannot save browser storage; changes may be lost when this tab closes.')
    return false
  }

}

function savedTime(raw: string): number {
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value === 'object' && value !== null && 'lastUsed' in value &&
        typeof value.lastUsed === 'number' && Number.isFinite(value.lastUsed)) return value.lastUsed
  } catch { /* Legacy values have no device timestamp. */ }
  return -Infinity
}

export function forgetDeviceValue(key: string): void {
  write(storage('localStorage'), key, null)
  write(storage('sessionStorage'), key, null)
  memory.delete(key)
}

export function saveDeviceValue(key: string, value: string): void {
  const encoded = JSON.stringify({ value, lastUsed: Date.now() })
  if (write(storage('localStorage'), key, encoded)) {
    memory.delete(key)
    write(storage('sessionStorage'), key, null)
  } else if (write(storage('sessionStorage'), key, encoded)) {
    memory.delete(key)
  } else {
    memory.set(key, encoded)
  }
}

/** Old releases kept raw values in the tab. Move those only after a durable write. */
export function readDeviceValue(key: string): string | null {
  const local = storage('localStorage')
  const session = storage('sessionStorage')
  const localValue = read(local, key)
  const sessionValue = read(session, key)
  const candidates = [localValue, sessionValue, memory.get(key) ?? null].filter((value) => value !== null)
  // A quota failure can leave an older local value behind a newer tab/memory value.
  const raw = candidates.reduce<string | null>((latest, value) =>
    latest === null || savedTime(value) >= savedTime(latest) ? value : latest, null)
  if (raw === null) return null
  let parsed: unknown
  try { parsed = JSON.parse(raw) } catch { /* The caller validates legacy values. */ }
  if (typeof parsed === 'object' && parsed !== null && 'lastUsed' in parsed) {
    if (!('value' in parsed) || typeof parsed.value !== 'string' ||
        typeof parsed.lastUsed !== 'number' || !Number.isFinite(parsed.lastUsed)) {
      forgetDeviceValue(key)
      throw new Error('Your saved device session is invalid. Please join again.')
    }
    if (Date.now() - parsed.lastUsed >= DEVICE_RETENTION_MS || parsed.lastUsed > Date.now()) {
      forgetDeviceValue(key)
      const related: Record<string, string> = {
        'yayplay.participant': 'yayplay.auth.player', 'yayplay.auth.player': 'yayplay.participant',
        'yayplay.hostRoom': 'yayplay.auth.host', 'yayplay.auth.host': 'yayplay.hostRoom',
        'yayplay.displayRoom': 'yayplay.auth.display', 'yayplay.auth.display': 'yayplay.displayRoom',
      }
      if (related[key]) forgetDeviceValue(related[key])
      return null
    }
    if (raw !== localValue && write(local, key, raw)) {
      write(session, key, null)
      memory.delete(key)
    }
    return parsed.value
  }
  if (raw === localValue) {
    forgetDeviceValue(key)
    throw new Error('Your saved device session is invalid. Please join again.')
  }
  saveDeviceValue(key, raw)
  return raw
}

export function roomRole(path = typeof window === 'undefined' ? '/join' : window.location.pathname): RoomRole {
  if (path === '/display') return 'display'
  if (path === '/host' || path.startsWith('/host/')) return 'host'
  return 'player'
}

export function deviceAuthStorage(role: RoomRole, legacyKey: string) {
  const key = `yayplay.auth.${role}`
  // Only this tab's legacy session belongs to this role. Never copy a profile session.
  if (readDeviceValue(key) === null) {
    const legacy = read(storage('sessionStorage'), legacyKey)
    if (legacy !== null) {
      saveDeviceValue(key, legacy)
      write(storage('sessionStorage'), legacyKey, null)
    }
  }
  return {
    getItem: () => readDeviceValue(key),
    setItem: (_key: string, value: string) => saveDeviceValue(key, value),
    removeItem: () => forgetDeviceValue(key),
  }
}
