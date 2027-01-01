import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  DEVICE_RETENTION_MS, deviceAuthStorage, forgetDeviceValue, readDeviceValue, saveDeviceValue,
} from '../platform/lib/deviceStorage'
import { forgetParticipant, readParticipant, saveParticipant } from '../platform/lib/clientRoom'
import { clearHostRoomHint, readHostRoomHint, saveHostRoomHint } from '../platform/lib/hostCheckpoint'

function store(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', store())
  vi.stubGlobal('sessionStorage', store())
  for (const key of ['test-seat', 'yayplay.participant', 'yayplay.hostRoom', 'yayplay.auth.player',
    'yayplay.auth.host', 'yayplay.auth.display']) forgetDeviceValue(key)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('keeps each role separate and moves only this tab’s legacy identity once', () => {
  sessionStorage.setItem('sb-test-auth-token', 'old-player')
  const player = deviceAuthStorage('player', 'sb-test-auth-token')
  expect(player.getItem()).toBe('old-player')
  expect(sessionStorage.getItem('sb-test-auth-token')).toBeNull()
  const host = deviceAuthStorage('host', 'sb-test-auth-token')
  const display = deviceAuthStorage('display', 'sb-test-auth-token')
  expect(host.getItem()).toBeNull()
  host.setItem('', 'new-host')
  display.setItem('', 'new-display')
  sessionStorage.clear()
  expect(deviceAuthStorage('player', 'sb-test-auth-token').getItem()).toBe('old-player')
  expect(host.getItem()).toBe('new-host')
  expect(display.getItem()).toBe('new-display')
  player.removeItem()
  expect(player.getItem()).toBeNull()
  expect(host.getItem()).toBe('new-host')
})

it('falls back to tab storage, then memory, and still forgets when storage is blocked', () => {
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new DOMException('Blocked') })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  saveDeviceValue('test-seat', 'tab')
  expect(sessionStorage.getItem('test-seat')).not.toBeNull()
  expect(readDeviceValue('test-seat')).toBe('tab')
  vi.spyOn(sessionStorage, 'setItem').mockImplementation(() => { throw new DOMException('Blocked') })
  sessionStorage.clear()
  saveDeviceValue('test-seat', 'memory')
  expect(readDeviceValue('test-seat')).toBe('memory')
  forgetDeviceValue('test-seat')
  expect(readDeviceValue('test-seat')).toBeNull()
})

it('handles blocked storage getters without dropping the current identity', () => {
  vi.stubGlobal('localStorage', undefined)
  vi.stubGlobal('sessionStorage', undefined)
  const auth = deviceAuthStorage('player', 'sb-test-auth-token')
  auth.setItem('', 'memory-player')
  expect(auth.getItem()).toBe('memory-player')
  auth.removeItem()
  expect(auth.getItem()).toBeNull()
})

it('does not resurrect a seat removed in another tab from an old memory copy', () => {
  saveDeviceValue('test-seat', 'Mia')
  localStorage.removeItem('test-seat')
  expect(readDeviceValue('test-seat')).toBeNull()
})

it('uses the newer fallback value when a quota failure leaves an old local value', () => {
  vi.useFakeTimers()
  saveDeviceValue('test-seat', 'old')
  vi.advanceTimersByTime(1)
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new DOMException('Quota exceeded') })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  saveDeviceValue('test-seat', 'new-tab-value')
  expect(readDeviceValue('test-seat')).toBe('new-tab-value')
  vi.advanceTimersByTime(1)
  vi.spyOn(sessionStorage, 'setItem').mockImplementation(() => { throw new DOMException('Quota exceeded') })
  saveDeviceValue('test-seat', 'new-memory-value')
  expect(readDeviceValue('test-seat')).toBe('new-memory-value')
})

it('forgets the player identity when an older seat expires even if the token was refreshed', () => {
  vi.useFakeTimers()
  saveParticipant({ playerId: crypto.randomUUID(), name: 'Mia', color: '#b71c1c',
    avatarId: '01-cat', roomCode: 'ABC234' })
  vi.advanceTimersByTime(DEVICE_RETENTION_MS - 1)
  const auth = deviceAuthStorage('player', 'sb-test-auth-token')
  auth.setItem('', 'refreshed-player')
  vi.advanceTimersByTime(1)
  expect(readParticipant()).toBeNull()
  expect(auth.getItem()).toBeNull()
})

it('remembers a seat and host hint across tab closure, including old-release migration', () => {
  const seat = { playerId: crypto.randomUUID(), name: 'Mia', color: '#b71c1c',
    avatarId: '01-cat' as const, roomCode: 'ABC234', contractVersion: 4 as const }
  sessionStorage.setItem('yayplay.participant', JSON.stringify(seat))
  sessionStorage.setItem('yayplay.hostRoom', JSON.stringify({ id: 'room-1', code: 'ABC234' }))
  expect(readParticipant()?.name).toBe('Mia')
  expect(readHostRoomHint()?.code).toBe('ABC234')
  sessionStorage.clear()
  expect(readParticipant()?.playerId).toBe(seat.playerId)
  expect(readHostRoomHint()?.id).toBe('room-1')
  forgetParticipant()
  clearHostRoomHint()
  expect(readParticipant()).toBeNull()
  expect(readHostRoomHint()).toBeNull()
})

it('forgets sign-in, seat and hint at exactly 24 hours without use, not earlier', () => {
  vi.useFakeTimers()
  const auth = deviceAuthStorage('player', 'sb-test-auth-token')
  auth.setItem('', 'player')
  saveParticipant({ playerId: crypto.randomUUID(), name: 'Mia', color: '#b71c1c',
    avatarId: '01-cat', roomCode: 'ABC234' })
  saveHostRoomHint({ id: 'room-1', code: 'ABC234' })
  vi.advanceTimersByTime(DEVICE_RETENTION_MS - 1)
  expect(auth.getItem()).toBe('player')
  expect(readParticipant()?.name).toBe('Mia')
  vi.advanceTimersByTime(1)
  expect(auth.getItem()).toBeNull()
  expect(readParticipant()).toBeNull()
  expect(readHostRoomHint()).toBeNull()
})
