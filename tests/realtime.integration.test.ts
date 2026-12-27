import { createClient } from '@supabase/supabase-js'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { createRoomCode } from '../src/platform/lib/roomCode'
import { integrationConfiguration } from './integrationConfig'

async function anonymous(url: string, key: string, captchaToken?: string): Promise<SupabaseClient> {
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const { data, error } = await client.auth.signInAnonymously(
    captchaToken ? { options: { captchaToken } } : undefined,
  )
  if (error || !data.user?.is_anonymous) throw new Error(`Anonymous sign-in failed: ${error?.message ?? 'invalid identity'}`)
  return client
}

function privateChannel(client: SupabaseClient, topic: string): RealtimeChannel {
  return client.channel(topic, { config: { private: true, broadcast: { ack: true } } })
}

function connect(channel: RealtimeChannel): Promise<'SUBSCRIBED' | 'DENIED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED' | 'TIMEOUT'> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('TIMEOUT'), 8000)
    channel.subscribe((status, error) => {
      if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        clearTimeout(timer)
        const denied = status === 'CHANNEL_ERROR' && error &&
          /policy|permission|unauthorized|forbidden/i.test(error.message)
        resolve(denied ? 'DENIED' : status)
      }
    })
  })
}

describe('approved disposable Supabase project', () => {
  it('reserves unique rooms and keeps a player hand off another player channel', async () => {
    const { url, key, captchaToken } = integrationConfiguration(process.env)
    const clients: SupabaseClient[] = []
    const channels: Array<{ client: SupabaseClient; channel: RealtimeChannel }> = []
    const rooms: Array<{ client: SupabaseClient; id: string }> = []
    let host: SupabaseClient | null = null
    let roomId: string | null = null
    try {
      for (let index = 0; index < 4; index++) clients.push(await anonymous(url, key, captchaToken))
      host = clients[0]!
      const code = createRoomCode()
      const [first, collision] = await Promise.all([
        host.rpc('yay_create_room', { p_code: code }),
        clients[3]!.rpc('yay_create_room', { p_code: code }),
      ])
      if (!first.error && typeof first.data?.id === 'string') rooms.push({ client: clients[0]!, id: first.data.id })
      if (!collision.error && typeof collision.data?.id === 'string') rooms.push({ client: clients[3]!, id: collision.data.id })
      const winner = first.error ? collision : first
      const loser = first.error ? first : collision
      if (first.error) host = clients[3]!
      if (winner.error || !winner.data || typeof winner.data.id !== 'string' || loser.error?.code !== '23505') {
        throw new Error('Concurrent room reservation did not produce exactly one winner.')
      }
      roomId = winner.data.id
      const entrants = clients.filter((client) => client !== host).slice(0, 2)
      const ids: string[] = []
      for (const [index, client] of entrants.entries()) {
        const { data: user } = await client.auth.getUser()
        if (!user.user) throw new Error('The test participant has no identity.')
        ids.push(user.user.id)
        const joined = await client.rpc('yay_join_room', {
          p_code: code, p_name: `Test ${index + 1}`, p_color: '#123456', p_role: 'player',
        })
        if (joined.error) throw new Error(`Join failed: ${joined.error.message}`)
        const present = await host.rpc('yay_set_presence', { p_room_id: roomId, p_player_id: user.user.id, p_connected: true })
        if (present.error) throw new Error(`Presence failed: ${present.error.message}`)
      }
      const started = await host.rpc('yay_start_game', { p_room_id: roomId })
      if (started.error || typeof started.data !== 'string') throw new Error(`Game start failed: ${started.error?.message ?? 'invalid game'}`)
      const topic = `room:${code}:${roomId}:out:${ids[0]}:${started.data}`
      const sender = privateChannel(host, topic)
      const owner = privateChannel(entrants[0]!, topic)
      const other = privateChannel(entrants[1]!, topic)
      channels.push({ client: host, channel: sender }, { client: entrants[0]!, channel: owner }, { client: entrants[1]!, channel: other })
      const received: unknown[] = []
      const leaked: unknown[] = []
      const forged: unknown[] = []
      sender.on('broadcast', { event: 'test:forged' }, ({ payload }) => forged.push(payload))
      owner.on('broadcast', { event: 'test:hand' }, ({ payload }) => received.push(payload))
      other.on('broadcast', { event: 'test:hand' }, ({ payload }) => leaked.push(payload))
      expect(await connect(sender)).toBe('SUBSCRIBED')
      expect(await connect(owner)).toBe('SUBSCRIBED')
      expect(await connect(other)).toBe('DENIED')
      expect(await owner.send({ type: 'broadcast', event: 'test:forged', payload: {} })).not.toBe('ok')
      const marker = crypto.randomUUID()
      expect(await sender.send({ type: 'broadcast', event: 'test:hand', payload: { marker } })).toBe('ok')
      await new Promise((resolve) => setTimeout(resolve, 1500))
      expect(received).toEqual([{ marker }])
      expect(leaked).toEqual([])
      expect(forged).toEqual([])

      const inputTopic = `room:${code}:${roomId}:in:${ids[0]}`
      const hostInput = privateChannel(host, inputTopic)
      const playerInput = privateChannel(entrants[0]!, inputTopic)
      channels.push({ client: host, channel: hostInput }, { client: entrants[0]!, channel: playerInput })
      hostInput.on('presence', { event: 'sync' }, () => {})
      expect(await connect(hostInput)).toBe('SUBSCRIBED')
      expect(await connect(playerInput)).toBe('SUBSCRIBED')
      expect(await playerInput.track({})).toBe('ok')
      await vi.waitFor(() => expect(Object.keys(hostInput.presenceState()).length).toBeGreaterThan(0),
        { timeout: 10000, interval: 200 })

      const ended = await host.rpc('yay_return_lobby', { p_room_id: roomId })
      if (ended.error) throw new Error('Could not return the test room to the lobby.')
      const restarted = await host.rpc('yay_start_game', { p_room_id: roomId })
      if (restarted.error || typeof restarted.data !== 'string' || restarted.data === started.data) {
        throw new Error('Could not start a distinct second test game.')
      }
      const nextTopic = `room:${code}:${roomId}:out:${ids[0]}:${restarted.data}`
      const nextSender = privateChannel(host, nextTopic)
      const nextOwner = privateChannel(entrants[0]!, nextTopic)
      channels.push({ client: host, channel: nextSender }, { client: entrants[0]!, channel: nextOwner })
      const nextReceived: unknown[] = []
      nextOwner.on('broadcast', { event: 'test:hand' }, ({ payload }) => nextReceived.push(payload))
      expect(await connect(nextSender)).toBe('SUBSCRIBED')
      expect(await connect(nextOwner)).toBe('SUBSCRIBED')
      const nextMarker = crypto.randomUUID()
      expect(await nextSender.send({ type: 'broadcast', event: 'test:hand', payload: { marker: nextMarker } })).toBe('ok')
      await vi.waitFor(() => expect(nextReceived).toEqual([{ marker: nextMarker }]), { timeout: 10000, interval: 200 })
      await new Promise((resolve) => setTimeout(resolve, 1500))
      expect(received).toEqual([{ marker }])

      expect(await entrants[0]!.removeChannel(owner)).toBe('ok')
      const stale = privateChannel(entrants[0]!, topic)
      channels.push({ client: entrants[0]!, channel: stale })
      expect(await connect(stale)).toBe('DENIED')
    } finally {
      const closed = await Promise.all(rooms.map(({ client, id }) => client.rpc('yay_close_room', { p_room_id: id })))
      await Promise.all(channels.map(({ client, channel }) => client.removeChannel(channel)))
      await Promise.all(clients.map((client) => client.auth.signOut({ scope: 'local' })))
      const failure = closed.find((result) => result.error)
      if (failure?.error) throw new Error(`Test room cleanup failed: ${failure.error.message}`)
    }
  }, 80000)
})
