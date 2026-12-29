import type { AvatarId } from './avatars'
import { DEFAULT_AVATAR_ID, isAvatarId } from './avatars'

export type GuestPreferences = { name: string; color: string; avatarId: AvatarId }

const KEY = 'yayplay.guest-preferences'
const COLOR = /^#[0-9a-f]{6}$/i

export type PreferenceRead = { value: GuestPreferences | null; error: string | null }

export function readGuestPreferences(): PreferenceRead {
  let raw: string | null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return { value: null, error: 'Browser preferences are unavailable. You can still enter your details below.' }
  }
  if (raw === null) return { value: null, error: null }
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    try { localStorage.removeItem(KEY) } catch { /* ignore cleanup failure */ }
    return { value: null, error: 'Saved guest details were invalid and have been cleared.' }
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value) ||
      !('name' in value) || typeof value.name !== 'string' || value.name.trim() !== value.name ||
      [...value.name].length < 1 || [...value.name].length > 24 ||
      !('color' in value) || typeof value.color !== 'string' || !COLOR.test(value.color) ||
      ('avatarId' in value && !isAvatarId(value.avatarId))) {
    try { localStorage.removeItem(KEY) } catch { /* ignore cleanup failure */ }
    return { value: null, error: 'Saved guest details were invalid and have been cleared.' }
  }
  return {
    value: {
      name: value.name,
      color: value.color,
      avatarId: 'avatarId' in value && isAvatarId(value.avatarId) ? value.avatarId : DEFAULT_AVATAR_ID,
    },
    error: null,
  }
}

export function saveGuestPreferences(value: GuestPreferences): string | null {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
    return null
  } catch {
    return 'These guest details could not be remembered on this browser. Your room seat is unchanged.'
  }
}

export function forgetGuestPreferences(): string | null {
  try {
    localStorage.removeItem(KEY)
    return null
  } catch {
    return 'Saved guest details could not be cleared. You can still continue manually.'
  }
}
