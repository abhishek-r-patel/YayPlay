import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetParticipant, readParticipant } from '../platform/lib/clientRoom'

beforeEach(() => {
  const values = new Map<string, string>()
  const storage: Storage = {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
  vi.stubGlobal('sessionStorage', storage)
})
afterEach(() => vi.unstubAllGlobals())

describe('saved participant', () => {
  it('reads a valid saved session and removes it only on request', () => {
    const saved = { playerId: crypto.randomUUID(), name: 'Alice', color: '#b71c1c', roomCode: 'ABC234' }
    sessionStorage.setItem('yayplay.participant', JSON.stringify(saved))
    expect(readParticipant()).toEqual(saved)
    forgetParticipant()
    expect(readParticipant()).toBeNull()
  })

  it('reports corrupt and invalid saved sessions instead of inventing a participant', () => {
    sessionStorage.setItem('yayplay.participant', '{')
    expect(readParticipant).toThrow('saved session is invalid')
    sessionStorage.setItem('yayplay.participant', JSON.stringify({
      playerId: crypto.randomUUID(), name: ' ', color: '#b71c1c', roomCode: 'ABC234',
    }))
    expect(readParticipant).toThrow('saved session is invalid')
  })
})
