import type { RealtimeChannel } from '@supabase/supabase-js'
import type { RoomInfo } from '../types/room'
import { normalizeCode } from './roomCode'
import { getSupabase } from './supabase'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function roomTopic(room: RoomInfo): string {
  if (!UUID.test(room.id) || room.code.length !== 6 || normalizeCode(room.code) !== room.code) {
    throw new Error('Invalid room.')
  }
  return `room:${room.code}:${room.id}`
}

export function ingressTopic(room: RoomInfo, playerId: string): string {
  if (!UUID.test(playerId)) throw new Error('Invalid player.')
  return `${roomTopic(room)}:in:${playerId}`
}

export function displayTopic(room: RoomInfo, displayId: string): string {
  if (!UUID.test(displayId)) throw new Error('Invalid display.')
  return `${roomTopic(room)}:display:${displayId}`
}

export function privateTopic(room: RoomInfo, playerId: string, gameId: string): string {
  if (!UUID.test(playerId) || !UUID.test(gameId)) throw new Error('Invalid private game topic.')
  return `${roomTopic(room)}:out:${playerId}:${gameId}`
}

export function validatePayloadSize(payload: unknown): void {
  let encoded: string | undefined
  try {
    encoded = JSON.stringify(payload)
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
    throw new Error('The room update cannot be serialized.')
  }
  if (encoded === undefined) throw new Error('The room update cannot be serialized.')
  if (new TextEncoder().encode(encoded).length > 8192) throw new Error('The room update is too large to send.')
}

/** Drops a connection that looks open but is dead, as after a phone sleeps. The next join opens a new one. */
export async function resetConnection(): Promise<void> {
  await getSupabase().realtime.disconnect()
}

export function channel(topic: string): RealtimeChannel {
  return getSupabase().channel(topic, { config: { private: true, broadcast: { self: false, ack: true } } })
}

/** How long to keep trying while someone opens or joins a room on a weak connection. */
export const CONNECT_PATIENCE_MS = 30_000

/** The server closed the channel, and the Realtime library will not reopen it. */
export class ChannelClosedError extends Error {}

/**
 * Resolves once joined. The library retries a failed join by itself, so with `patienceMs`
 * a slow or dropped first attempt is not an error until that time has passed.
 */
export function subscribe(
  channel: RealtimeChannel,
  onStatus?: (connected: boolean, error?: Error) => void,
  patienceMs = 0,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = window.setTimeout(() => {
      settled = true
      reject(new Error('The connection is too slow or was lost. Check the Wi-Fi and try again.'))
    }, patienceMs || 12000)
    channel.subscribe((status, error) => {
      if (status === 'SUBSCRIBED') {
        window.clearTimeout(timer)
        onStatus?.(true)
        if (!settled) { settled = true; resolve() }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        const reason = status === 'CLOSED'
          ? new ChannelClosedError('The room connection was closed.')
          : error ?? new Error('The room connection was interrupted or rejected.')
        onStatus?.(false, reason)
        const final = !patienceMs || status === 'CLOSED' || /unauthorized|permission/i.test(reason.message)
        if (!settled && final) {
          window.clearTimeout(timer)
          settled = true
          reject(reason)
        }
      }
    })
  })
}

export async function broadcast(channel: RealtimeChannel, event: string, payload: unknown): Promise<void> {
  validatePayloadSize(payload)
  const result = await channel.send({ type: 'broadcast', event, payload })
  if (result !== 'ok') throw new Error('Could not send the room update. Check your connection.')
}
